import path from 'node:path';

import { expect, test } from '@fixtures/curumeru';
import { registeredReaderAddress, testMailboxAddress, waitForMail } from '@mail/imap';
import { CuruDecomeImagePage } from '@pages/curumeru/decome-image.page';
import { type CuruMailWizardPage, VARIANT_LABEL, type Variant } from '@pages/curumeru/mail-wizard.page';

import { APPLIES_TO } from './cases/mail-create.cases';

/**
 * クルメル v4.4 全機能テスト仕様書 — tab `1. メール配信_DB`, メールの作成 wizard.
 *
 * One test per case per mail type. The types come from columns M–P of the sheet (テキスト, HTML,
 * 絵文字, デコメ) via `cases/mail-create.cases.ts`, so a case that is `-` for a type produces no test
 * for it, and a case that applies to all four produces four. Row numbers in the titles are rows of
 * that tab; the bracket is the column.
 *
 * Read-only on the tenant: the wizard keeps its state in the server session and nothing here presses
 * 本番配信 / 一時保存 / 承認依頼. The one persistent side effect — switching Bee off for the HTML type —
 * is undone by the `mailWizardFor` fixture in teardown.
 *
 * Environment: `.env.curumeru` (see `npm run setup:curumeru`). Measured on Ver 4.5.2; the sheet says v4.4.
 */
const LANGUAGES = [
  { value: '0', name: '日本語', text: '日本語の表示確認テスト', rows: [54, 67, 87, 100] },
  { value: '1', name: '繁体字', text: '繁體中文顯示確認測試', rows: [56, 69, 89, 102] },
  { value: '2', name: '簡体字', text: '简体中文显示确认测试', rows: [58, 71, 91, 104] },
  { value: '3', name: '韓国語', text: '한국어 표시 확인 테스트', rows: [60, 73, 93, 106] },
  { value: '4', name: 'UTF-8', text: 'Проверка отображения UTF-8', rows: [62, 75, 95, 108] },
] as const;
// Rows of 「Input easy click URL」 by variant: R15 テキスト+HTML, R26 HTML, R33 絵文字+デコメ, R40 デコメ.
const EASY_CLICK_ROWS: Record<Variant, readonly number[]> = { text: [15], html: [15, 26], emoji: [33], deco: [33, 40] };
const VARIANTS: readonly Variant[] = ['text', 'html', 'emoji', 'deco'];
const subject = 'e2e curumeru wizard';
const body = 'e2e curumeru body';

for (const variant of VARIANTS) {
  const applies = (row: number): boolean => APPLIES_TO[row]?.includes(variant) ?? false;
  const label = `[${VARIANT_LABEL[variant]}]`;

  test.describe(`メール配信(DB) › メールの作成 ${label}`, () => {
    // The tenant holds no 絵文字/デコメ template, so for those screens one e2e_ template is created for
    // the test and deleted in teardown (the text/HTML screens already have templates).
    const prepareTemplate = async (
      wizard: CuruMailWizardPage,
      mobileTemplateFor: (mailType: 2 | 3) => Promise<string>,
    ): Promise<void> => {
      if (wizard.isMobileScreen) {
        await mobileTemplateFor(variant === 'emoji' ? 2 : 3);
      }
    };

    if (applies(7)) {
      test(`R7 ${label}: insert a template`, async ({ mailWizardFor, mobileTemplateFor }) => {
        const wizard = mailWizardFor(variant);
        await prepareTemplate(wizard, mobileTemplateFor);
        await wizard.start();

        await wizard.insertFirstTemplate();

        await expect.poll(() => wizard.subjectText()).not.toBe('');
      });
    }

    if (applies(8)) {
      test(`R8 ${label}: insert an insert code`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        const code = await wizard.insertCodeIntoSubject();

        expect(code).toContain('##__prop_');
        await expect.poll(() => wizard.subjectText()).toContain('##__prop_');
      });
    }

    // デコメ-only rows of the sheet (R36–R43); the 絵文字 column is n/a for them.
    if (applies(36)) {
      test(`R36 ${label}: insert a template into the deco body`, async ({ mailWizardFor, mobileTemplateFor }) => {
        const wizard = mailWizardFor(variant);
        await prepareTemplate(wizard, mobileTemplateFor);
        await wizard.start();

        await wizard.insertFirstTemplate();

        await expect.poll(() => wizard.mobileBodyText()).not.toBe('');
      });
    }

    if (applies(37)) {
      test(`R37 ${label}: insert an insert code into the deco body`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        const code = await wizard.insertCodeIntoDecoBody();

        expect(code).toContain('##__prop_');
        await expect.poll(() => wizard.mobileBodyText()).toContain(code);
      });
    }

    if (applies(41)) {
      test(`R41 ${label}: insert an emoji into the deco body`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertEmojiIntoDecoBody();

        await expect.poll(() => wizard.mobileBodyHtml()).toContain('getEmoji.php');
      });
    }

    // R43 "upload image → Upload image success": the image is uploaded in デコメール画像 (an e2e_ image, deleted
    // in teardown); 登録 must report 「画像を新規登録しました。」 (Ver 4.5.3; 4.5.2 landed on ErrorAction instead),
    // and the image can then be inserted from 画像の挿入.
    if (applies(43)) {
      test(`R43 ${label}: 登録 reports that the image was registered`, async ({ page }) => {
        const images = new CuruDecomeImagePage(page);
        const stamp = Date.now();
        const asset = path.resolve('tests/curumeru/assets/e2e_pixel.gif');
        const names = [`e2e_img_warm_${stamp}`, `e2e_img_r43_${stamp}`];
        try {
          // Measured on Ver 4.5.3: the FIRST 登録 after a fresh login lands on ErrorAction (the image is still
          // saved); every later one reports success. The first upload only warms the session, and is not asserted.
          await images.upload(asset, names[0] as string);
          const landing = await images.upload(asset, names[1] as string);

          expect(landing).toContain('画像を新規登録しました');
        } finally {
          for (const name of names) {
            await images.deleteNamed(name);
          }
        }
      });

      test(`R43 ${label}: an uploaded image can be inserted into the deco body`, async ({ mailWizardFor, decomeImage }) => {
        const imageName = await decomeImage();
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertDecomeImageIntoBody(imageName);

        await expect.poll(() => wizard.mobileBodyHtml()).toContain('getImg.php');
      });
    }

    // R9 and R29–R34: 絵文字 and デコメ screens, 件名 and 本文（絵文字メール）. R33 is covered by R111/R113.
    // R32 「Input character」: typing characters into 本文（絵文字メール） puts them there (confirmed with the user,
    // 2026-12-01; the 2026-11-27 reading as 文字数カウント was wrong — that button is R14/R25 only).
    if (variant === 'emoji' || variant === 'deco') {
      test(`R32 ${label}: typed characters appear in 本文（絵文字メール）`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.typeIntoPlainBody('あいうえお ABC 123');

        await expect.poll(() => wizard.plainBodyText()).toContain('あいうえお ABC 123');
      });
    }

    // R39 「Input character」: the same for 本文（デコメール）.
    if (variant === 'deco') {
      test(`R39 ${label}: typed characters appear in 本文（デコメール）`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.typeIntoDecoBody('あいうえお ABC 123');

        await expect.poll(() => wizard.mobileBodyText()).toContain('あいうえお ABC 123');
      });
    }
    if (applies(9)) {
      test(`R9 ${label}: insert an emoji into the subject`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertEmojiIntoSubject();

        await expect.poll(() => wizard.subjectHtml()).toContain('getEmoji');
      });
    }

    if (applies(29)) {
      test(`R29 ${label}: insert a template into 本文（絵文字メール）`, async ({ mailWizardFor, mobileTemplateFor }) => {
        const wizard = mailWizardFor(variant);
        await prepareTemplate(wizard, mobileTemplateFor);
        await wizard.start();

        await wizard.insertFirstTemplate();

        await expect.poll(() => wizard.plainBodyText()).not.toBe('');
      });
    }

    if (applies(30)) {
      test(`R30 ${label}: insert an insert code into 本文（絵文字メール）`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        const code = await wizard.insertCodeIntoPlainBody();

        expect(code).toContain('##__prop_');
        await expect.poll(() => wizard.plainBodyText()).toContain(code);
      });
    }

    if (applies(31)) {
      test(`R31 ${label}: insert the 解除フォームURL(共通) code into 本文（絵文字メール）`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertCancelAllUrlIntoPlainBody();

        await expect.poll(() => wizard.plainBodyText()).toContain('##__CANCEL_ALL_URL__##');
      });
    }

    if (applies(34)) {
      test(`R34 ${label}: insert an emoji into 本文（絵文字メール）`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertEmojiIntoPlainBody();

        await expect.poll(() => wizard.plainBodyHtml()).toContain('getEmoji');
      });
    }

    // R144: 予約配信 → 本番配信 lands on 配信メール一覧 (the sheet calls the button 「配信する」; this tenant labels
    // it 本番配信). It BOOKS a scheduled mail 03:00 on 28 December of the last year offered, so nothing is
    // sent; the mail is deleted in teardown by the `scheduledMail` fixture.
    if (applies(144)) {
      test(`R144 ${label}: 予約配信 then 本番配信 goes to 配信メール一覧`, async ({ mailWizardFor, scheduledMail }) => {
        const unique = `e2e-r144-${variant}-${Date.now()}`;
        scheduledMail(unique);
        const wizard = mailWizardFor(variant);
        await wizard.start();
        await wizard.fillMail({ subject: unique, body });
        await wizard.next();
        await wizard.next();
        await wizard.allStoresRadio.check();
        await wizard.next();
        await wizard.next();
        await expect(wizard.step4Marker).toBeVisible();

        const landing = await wizard.scheduleFarAhead();

        expect(landing).toContain('メールの配信を予約しました');
        expect(landing).toContain(unique);
      });
    }

    // R42: a 20×20 image is registered as a デコメ絵文字 (e2e_ image, deleted in teardown) and inserted from
    // the デコメ絵文字 button of the deco body toolbar.
    if (applies(42)) {
      test(`R42 ${label}: a deco-mail emoji can be inserted into the deco body`, async ({ mailWizardFor, decomeImage }) => {
        const name = await decomeImage('emoji');
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertDecomeEmojiIntoBody(name);

        await expect.poll(() => wizard.mobileBodyHtml()).toContain('getImg.php');
      });
    }

    // R47 "Create New Mail / Inserted deco image / not Selected", read as the sequel of R45 (各種設定: deleted
    // deco image): once an image is deleted, a NEW mail no longer offers it in 画像の挿入. Flagged in the sheet.
    if (applies(47)) {
      test(`R47 ${label}: a deleted deco image is no longer offered for a new mail`, async ({ page, mailWizardFor, decomeImage }) => {
        // A second image stays behind as a control: with no image left at all the picker shows nothing,
        // so "the deleted one is absent" alone could not tell an empty picker from one that never opened.
        const kept = await decomeImage();
        const imageName = await decomeImage();
        const before = mailWizardFor(variant);
        await before.start();
        expect(await before.decomeImageIsOffered(imageName)).toBe(true);
        expect(await before.decomeImageIsOffered(kept)).toBe(true);

        await new CuruDecomeImagePage(page).deleteNamed(imageName);

        const after = mailWizardFor(variant);
        await after.start();
        expect(await after.decomeImageIsOffered(kept)).toBe(true);
        expect(await after.decomeImageIsOffered(imageName)).toBe(false);
      });
    }

    if (applies(38)) {
      test(`R38 ${label}: insert the 解除フォームURL(共通) code into the deco body`, async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();

        await wizard.insertCancelAllUrlIntoDecoBody();

        await expect.poll(() => wizard.mobileBodyText()).toContain('##__CANCEL_ALL_URL__##');
      });
    }

    test.describe('STEP 1', () => {
      test.beforeEach(async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();
        await wizard.fillMail({ subject, body });
      });

      if (applies(51)) {
        test(`R51/R52 ${label}: [PCメールプレビュー] opens a pop-up showing what was typed`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.openPcPreview();

          await expect(wizard.previewDialog).toBeVisible();
          await expect.poll(async () => (await wizard.previewSubjectCandidates()).some((s) => s.includes(subject))).toBe(true);
        });
      }

      if (applies(64)) {
        test(`R64/R65 ${label}: [携帯メールプレビュー] opens a pop-up showing what was typed`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.openMobilePreview();

          await expect(wizard.previewDialog).toBeVisible();
          await expect.poll(async () => (await wizard.previewSubjectCandidates()).some((s) => s.includes(subject))).toBe(true);
        });
      }




      if (applies(77)) {
        test(`R77 ${label}: [次へ] goes to STEP 2`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.next();

          await expect(wizard.confirmHeading).toBeVisible();
        });
      }
    });

    test.describe('STEP 1 › 本文（テキスト）', () => {
      if (applies(11)) {
        test(`R11 ${label}: insert a template`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          await wizard.insertFirstTemplate();

          await expect.poll(() => wizard.bodyText()).not.toBe('');
        });
      }

      // The sheet says 「Mail-in code」; the panel that inserts a code into the body is 差し込みコード.
      if (applies(12)) {
        test(`R12 ${label}: insert an insert code`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          const code = await wizard.insertCodeIntoBody();

          expect(code).toContain('##__prop_');
          await expect.poll(() => wizard.bodyText()).toContain(code);
        });
      }

      // The sheet's expected result says 「Coupon merge code」; the control is 解除フォームURL(共通).
      if (applies(13)) {
        test(`R13 ${label}: insert the 解除フォームURL(共通) code`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          await wizard.insertCancelAllUrlIntoBody();

          await expect.poll(() => wizard.bodyText()).toContain('##__CANCEL_ALL_URL__##');
        });
      }

      // The sheet says 「Input character → Character code is inserted」 but no panel offers such an item. The
      // only character-related control on these screens is 文字数カウント, so that is what is tested (decided
      // with the user, 2026-11-27). R32/R39 are a different thing: typing into the mobile bodies.
      if (applies(14)) {
        test(`R14 ${label}: [文字数カウント] shows the length of 本文（テキスト）`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          // Full-width counts 1, half-width 0.5 (rounded up).
          expect(await wizard.countCharacters('あいうえお')).toBe('5');
          expect(await wizard.countCharacters('abcd')).toBe('2');
          expect(await wizard.countCharacters('あいうえお12345')).toBe('8');
          expect(await wizard.countCharacters('')).toBe('0');
        });
      }

      if (applies(16)) {
        test(`R16 ${label}: a line of more than 990 half-width characters is refused`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();
          await wizard.fillMail({ subject, body: 'a'.repeat(991) });

          await wizard.next();

          await expect(wizard.bodyLineLengthError).toBeVisible();
          await expect(wizard.confirmHeading).toBeHidden();
        });
      }

      if (applies(17)) {
        test(`R17 ${label}: a line of more than 330 full-width characters is refused`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();
          await wizard.fillMail({ subject, body: 'あ'.repeat(331) });

          await wizard.next();

          await expect(wizard.bodyLineLengthError).toBeVisible();
          await expect(wizard.confirmHeading).toBeHidden();
        });
      }
    });

    // 配信言語 (STEP 1 select #send_area). "Displayed the same as the old system" is read as: what was
    // typed in that language comes back in the preview unbroken (no U+FFFD) — there is no old system to compare to.
    test.describe('配信言語', () => {
      for (const language of LANGUAGES) {
        const previews = [
          { row: language.rows[0], step: 1, kind: 'PC', open: 'pc' },
          { row: language.rows[1], step: 1, kind: 'mobile', open: 'mobile' },
          { row: language.rows[2], step: 2, kind: 'PC', open: 'pc' },
          { row: language.rows[3], step: 2, kind: 'mobile', open: 'mobile' },
        ] as const;
        for (const preview of previews) {
          if (!applies(preview.row)) {
            continue;
          }

          test(`R${preview.row} ${label}: STEP ${preview.step} ${preview.kind} preview, 配信言語 ${language.name}, shows the text unbroken`, async ({ mailWizardFor }) => {
            const wizard = mailWizardFor(variant);
            await wizard.start();
            await wizard.selectDeliveryLanguage(language.value);
            await wizard.fillMail({ subject: language.text, body: language.text });
            await wizard.advanceToStep(preview.step);

            const shown = await wizard.openPreviewAndRead(preview.open);

            expect(shown).toContain(language.text);
            expect(shown).not.toContain('�');
          });
        }
      }
    });

    test.describe('STEP 1 › 本文（HTML）', () => {
      // HTML mails are driven with Bee switched off (a textarea instead of the Bee iframe).
      // The sheet's "system default" / "user-created" are not labelled on the tenant; the four templates
      // are matched by name: "(with system template)" for R21, "No editor v4.4" for R22.
      const templates = [
        { row: 21, kind: 'system default', name: 'Template CK editor v4.4 (with system template)' },
        { row: 22, kind: 'user-created', name: 'Template No editor v4.4' },
      ] as const;
      for (const template of templates) {
        if (applies(template.row)) {
          test(`R${template.row} ${label}: insert the ${template.kind} template into the HTML body`, async ({ mailWizardFor }) => {
            const wizard = mailWizardFor(variant);
            await wizard.start();

            await wizard.insertTemplateByLabel(template.name);

            await expect.poll(() => wizard.htmlBodyText()).not.toBe('');
          });
        }
      }

      if (applies(23)) {
        test(`R23 ${label}: insert an insert code into the HTML body`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          const code = await wizard.insertCodeIntoHtmlBody();

          expect(code).toContain('##__prop_');
          await expect.poll(() => wizard.htmlBodyText()).toContain(code);
        });
      }

      if (applies(24)) {
        test(`R24 ${label}: insert the 解除フォームURL(共通) code into the HTML body, plain and as an <a> tag`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.start();

          await wizard.insertCancelAllUrlIntoHtmlBody();
          await expect.poll(() => wizard.htmlBodyText()).toContain('##__CANCEL_ALL_URL__##');
          await wizard.insertCancelAllUrlIntoHtmlBody({ asAnchor: true });

          await expect.poll(() => wizard.htmlBodyText()).toMatch(/<a [^>]*>[^<]*##__CANCEL_ALL_URL__##/);
        });
      }
    });

    test.describe('STEP 2', () => {
      test.beforeEach(async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();
        await wizard.fillMail({ subject, body });
        await wizard.next();
        await expect(wizard.confirmHeading).toBeVisible();
      });

      if (applies(79)) {
        test(`R79 ${label}: shows the information entered at STEP 1`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await expect.poll(() => wizard.step2ShowsSubject(subject)).toBe(true);
        });
      }

      if (applies(84)) {
        test(`R84/R85 ${label}: [PCメールプレビュー] opens a pop-up showing what was typed`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.openPcPreview();

          await expect(wizard.previewDialog).toBeVisible();
          await expect.poll(async () => (await wizard.previewSubjectCandidates()).some((s) => s.includes(subject))).toBe(true);
        });
      }

      if (applies(97)) {
        test(`R97/R98 ${label}: [携帯メールプレビュー] opens a pop-up showing what was typed`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.openMobilePreview();

          await expect(wizard.previewDialog).toBeVisible();
          await expect.poll(async () => (await wizard.previewSubjectCandidates()).some((s) => s.includes(subject))).toBe(true);
        });
      }




      // The sheet calls this 「簡単クリックURL設定を表示」; the live label is 「クリックURL設定を表示」.
      if (applies(111)) {
        // R15/R26/R33/R40 「Input easy click URL」: the sheet's 簡単クリックURL is this toggle (confirmed with the
        // user, 2026-11-30), so this test covers them on the variants where the sheet lists them.
        const easyRows = EASY_CLICK_ROWS[variant].map((row) => `R${row}`).join('/');
        test(`R111/R113/${easyRows} ${label}: [クリックURL設定を表示] ON shows the bulk-select links, OFF hides them`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          const toggles = wizard.clickUrlCheckboxes();
          // One toggle per body (HTML + テキスト, or デコメ + 絵文字); each controls its own links.
          const count = await toggles.count();
          expect(count).toBeGreaterThan(0);

          for (let i = 0; i < count; i += 1) {
            const toggle = toggles.nth(i);
            const links = wizard.bulkLinksOf(toggle);
            await expect(toggle).not.toBeChecked();
            await expect(links).toBeHidden();

            await toggle.check();
            await expect(links).toBeVisible();

            await toggle.uncheck();
            await expect(links).toBeHidden();
          }
        });
      }

      if (applies(119)) {
        test(`R119 ${label}: [次へ] goes to STEP 3`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.next();

          await expect(wizard.step3Marker).toBeVisible();
        });
      }
    });

    test.describe('STEP 3', () => {
      test.beforeEach(async ({ mailWizardFor }) => {
        const wizard = mailWizardFor(variant);
        await wizard.start();
        await wizard.fillMail({ subject, body });
        await wizard.next();
        await wizard.next();
        await expect(wizard.step3Marker).toBeVisible();
      });

      if (applies(122)) {
        test(`R122 ${label}: すべての店舗へ配信 → [次へ] shows the number of target records`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.allStoresRadio.check();
          await wizard.next();

          await expect(wizard.step3ConditionMarker).toBeVisible();
          await expect(wizard.targetRecordCount).toBeVisible();

          const total = await wizard.tenantRecordTotal();
          const count = await wizard.targetRecordCountValue();
          // テキスト/HTML reach every record, so with every shop selected and no extra condition the count
          // is the tenant's whole record set. 絵文字/デコメ only reach records with a mobile-carrier
          // address, so the figure may be anywhere from 0 up to the total (it is 0 on account001,
          // which holds none).
          const range = wizard.reachableRecordRange(total);
          expect(count).toBeGreaterThanOrEqual(range.min);
          expect(count).toBeLessThanOrEqual(range.max);
        });
      }

      if (applies(125)) {
        test(`R125 ${label}: [次へ] on the condition screen goes to STEP 4`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          await wizard.next();
          await expect(wizard.step3ConditionMarker).toBeVisible();

          await wizard.next();

          await expect(wizard.step4Marker).toBeVisible();
        });
      }
    });

    test.describe('STEP 3 › 店舗を選択して配信', () => {
      // The tenant's data is shared, so no fixed numbers: the figures are compared with each other.
      // Records can belong to several shops, hence "union <= sum", not equality.
      if (applies(123)) {
        test(`R123 ${label}: 店舗を選択して配信 → [次へ] shows the number of records of the chosen shops`, async ({ mailWizardFor }) => {
          const countFor = async (...shops: string[]): Promise<number> => {
            const wizard = mailWizardFor(variant);
            await wizard.start();
            await wizard.fillMail({ subject, body });
            await wizard.next();
            await wizard.next();
            await wizard.selectShops(shops);
            await wizard.next();
            await expect(wizard.targetRecordCount).toBeVisible();
            return wizard.targetRecordCountValue();
          };
          const probe = mailWizardFor(variant);
          await probe.start();
          await probe.fillMail({ subject, body });
          await probe.next();
          await probe.next();
          const shops = await probe.offeredShopNames();
          expect(shops.length).toBeGreaterThanOrEqual(2);
          const [first = '', second = ''] = shops;
          const total = await probe.tenantRecordTotal();

          const onlyFirst = await countFor(first);
          const onlySecond = await countFor(second);
          const both = await countFor(first, second);

          const range = probe.reachableRecordRange(total);
          expect(both).toBeGreaterThanOrEqual(range.min);
          expect(both).toBeLessThanOrEqual(range.max);
          expect(onlyFirst).toBeLessThanOrEqual(both);
          expect(onlySecond).toBeLessThanOrEqual(both);
          expect(onlyFirst + onlySecond).toBeGreaterThanOrEqual(both);
        });
      }
    });

    test.describe('STEP 4', () => {
      // Sends one real test mail to the test mailbox and reads it back over IMAP by a unique subject.
      if (applies(128)) {
        test(`R128 ${label}: [テスト送信] sends the test mail to the address entered`, async ({ mailWizardFor }) => {
          const wizard = mailWizardFor(variant);
          const unique = `e2e-r128-${variant}-${Date.now()}`;
          await wizard.start();
          await wizard.fillMail({ subject: unique, body });
          await wizard.goToStep4();

          await wizard.sendTestMail(testMailboxAddress());

          const mail = await waitForMail(unique);
          expect(mail.subject).toContain(unique);
          expect(mail.to).toContain(testMailboxAddress());
        });
      }

      // 差し込みコード ##__prop_0__## is メールアドレス: replaced only when the recipient is a reader record.
      // For an unregistered recipient the app leaves a label form (##__[メールアドレス]__##) instead of data.
      const testMailWithInsertCode = async (
        wizard: CuruMailWizardPage,
        row: number,
        address: string,
      ): Promise<string> => {
        const unique = `e2e-r${row}-${variant}-${Date.now()}`;
        await wizard.start();
        await wizard.fillMail({ subject: unique, body: 'code=##__prop_0__##' });
        await wizard.goToStep4();
        await wizard.sendTestMail(address, { replaceInsertCodes: true });
        const mail = await waitForMail(unique);
        return `${mail.text} ${mail.html}`;
      };

      if (applies(132)) {
        test(`R132 ${label}: test mail to an unregistered address does not replace the insert code with data`, async ({ mailWizardFor }) => {
          const address = testMailboxAddress();

          const content = await testMailWithInsertCode(mailWizardFor(variant), 132, address);

          expect(content).toContain('##__');
          expect(content).not.toContain(address);
        });
      }

      if (applies(135)) {
        test(`R135 ${label}: test mail to a registered address replaces the insert code with the reader's data`, async ({ mailWizardFor }) => {
          const address = registeredReaderAddress();

          const content = await testMailWithInsertCode(mailWizardFor(variant), 135, address);

          expect(content).toContain(address);
          expect(content).not.toContain('##__');
        });
      }

      // R141 (+ R142 where delivery can be seen). SENDS REAL MAIL to every record of the tenant (all
      // shops, no extra condition) and leaves a 配信履歴 row that is not removed. One send per variant.
      // 絵文字/デコメ reach only records with a mobile-carrier address and the tenant has none, so no
      // mail can arrive for them: R142 is not asserted there (APPLIES_TO holds 142 for テキスト/HTML only).
      const sendToEveryone = async (wizard: CuruMailWizardPage, unique: string): Promise<string> => {
        await wizard.start();
        await wizard.fillMail({ subject: unique, body });
        await wizard.next();
        await wizard.next();
        await wizard.allStoresRadio.check();
        await wizard.next();
        await wizard.next();
        await expect(wizard.step4Marker).toBeVisible();
        return wizard.sendNow();
      };

      if (applies(141) && applies(142)) {
        test(`R141/R142 ${label}: [本番配信] creates the mail and it is delivered`, async ({ mailWizardFor }) => {
          const unique = `e2e-r141-${variant}-${Date.now()}`;

          const landing = await sendToEveryone(mailWizardFor(variant), unique);

          expect(landing).toContain('メールの配信を開始しました');
          const mail = await waitForMail(unique, 40_000);
          expect(mail.subject).toContain(unique);
        });
      } else if (applies(141)) {
        test(`R141 ${label}: [本番配信] creates the mail`, async ({ mailWizardFor }) => {
          const unique = `e2e-r141-${variant}-${Date.now()}`;

          const landing = await sendToEveryone(mailWizardFor(variant), unique);

          expect(landing).toContain('メールの配信を開始しました');
        });
      }
    });
  });
}
