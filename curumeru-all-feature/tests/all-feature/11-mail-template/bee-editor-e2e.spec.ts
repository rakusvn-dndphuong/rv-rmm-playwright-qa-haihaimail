/**
 * 全機能テスト v4.4 – tab「11. メールテンプレート_E2E」
 * Sheet: 1xpd-lwPc-m4L9m7KceMavx1_60HUnn1zKe_F_Wrqn0Y (gid 1884747209)
 * Project CuruDBLess = phần A (case1), CuruDB = phần B (case2).
 * Mỗi test.step = 1 bước n.m của sheet; tên step giữ đúng số bước để đối chiếu.
 */
import path from 'path';
import fs from 'fs';
import { test, expect } from '../../../fixtures/account';
import { login } from '../../../pages/LoginPage';
import { TemplateListPage } from '../../../pages/TemplateListPage';
import { TemplateFormPage } from '../../../pages/TemplateFormPage';
import { TemplateViewPage } from '../../../pages/TemplateViewPage';

const IMG1 = path.join(__dirname, '../../../fixtures/images/e2e-image-1.png');
const IMPORT_URL = process.env.IMPORT_IMAGE_URL ?? '';
const RESPONSIVE = 'HTML（レスポンシブ対応エディタ）';

type Flow = { no: 1 | 2; title: string; useDefault: boolean };
const FLOWS: Flow[] = [
  { no: 1, title: 'Template A – có sử dụng template mặc định của hệ thống', useDefault: true },
  { no: 2, title: 'Template B – không sử dụng template mặc định của hệ thống', useDefault: false },
];
// Mẫu「HTMLデザイン集」: tạo mới dùng mẫu 1, sửa đổi sang mẫu 2 (khác mẫu đang dùng)
const DESIGN_CREATE = '参考情報の共有用';
const DESIGN_EDIT = '資料/ホワイトペーパー配信用';
// Nội dung bước 2.1 (Template B) – theo E40/E102 của sheet
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ１２３４５６７８９０';
const MERGE_TAG = '##__prop_0__##'; // マージタグ「メールアドレス」(DB)
const MERGE_TAG_DBLESS = '##__メールアドレス__##'; // DBレス: gõ trực tiếp
// Sau khi lưu, màn hình xem/sửa hiển thị merge tag dạng ##__[メールアドレス]__## thay cho ##__prop_0__##
const norm = (body: string) => body.replace(/##__\[メールアドレス\]__##/g, MERGE_TAG);
const SPECIAL_LINK = { category: '解除フォームURL(共通)', link: '##__CANCEL_ALL_URL__##' };
const LINKS = ['http://www.rakus.co.jp', 'https://www.curumeru.jp'];
const BUTTON = { text: 'Google', url: 'https://translate.google.com/' };
const BLOCKS = ['テキスト', '画像', 'ボタン', 'ディバイダ', 'ソーシャル', 'HTML'];

for (const f of FLOWS) {
  test(`${f.no}. Luồng ${f.title}`, async ({ page, account }) => {
    // DBレス: không có「マージ タグ」/「特殊リンク」→ gõ tay ##__メールアドレス__##, bỏ 特殊リンク (E40/N40)
    const dbless = account.label === 'CuruDBLess';
    const mergeText = dbless ? MERGE_TAG_DBLESS : MERGE_TAG;
    const stamp = Date.now();
    const name = `E2E-${account.label}-${f.no}-${stamp}`;
    const copyName = `${name}_copy`;
    const list = new TemplateListPage(page, account.baseURL);
    const form = new TemplateFormPage(page);
    const view = new TemplateViewPage(page);
    // Tên ảnh duy nhất mỗi lần chạy, tránh trùng ảnh còn lại của lần chạy trước trong kho ảnh Bee
    const IMG1_NAME = `e2e-${account.label}-${f.no}-${stamp}.png`;
    const img1 = test.info().outputPath(IMG1_NAME);
    fs.copyFileSync(IMG1, img1);
    let bodyAtCreate = '';
    let bodyAfterEdit = '';

    await login(page, account);

    await test.step(`${f.no}.1 Tạo mới template`, async () => {
      await list.open();
      await list.clickCreateNew();
      await form.fillBasic({ name, subject: `件名 ${name}` });
      await form.switchToBeeEditor();
      // Template A: chọn mẫu「HTMLデザイン集」(ngoài Bee) rồi mở Bee; Template B: mở Bee với stage trống, thêm 6 block
      if (f.useDefault) await form.bee.chooseDefaultTemplate(DESIGN_CREATE);
      await form.bee.open();
      if (f.useDefault) await form.bee.addContentBlocks(['画像']); // block 画像 trống để mở ファイル マネージャ
      else {
        await form.bee.addContentBlocks(BLOCKS);
        await form.bee.clearText();
        if (dbless) await form.bee.typeText(`${MERGE_TAG_DBLESS} 様`);
        else {
          await form.bee.insertMergeTag('メールアドレス');
          await form.bee.typeText('様'); // Bee tự thêm 1 dấu cách sau merge tag
        }
        await form.bee.newLine();
        await form.bee.typeText(ALPHA);
        if (!dbless) {
          await form.bee.newLine();
          await form.bee.insertSpecialLink(SPECIAL_LINK.category, SPECIAL_LINK.link);
        }
        for (const url of LINKS) {
          await form.bee.newLine();
          await form.bee.insertLink(url);
        }
      }

      // ファイル マネージャ (nút「参照」của block 画像 trống)
      await form.bee.openFileManager();
      await form.bee.upload(img1);
      await expect(form.bee.fileItem(IMG1_NAME)).toBeVisible({ timeout: 30_000 });
      test.skip(!IMPORT_URL, 'Chưa set IMPORT_IMAGE_URL trong .env');
      const importName = IMPORT_URL.split('/').pop()!;
      await form.bee.importFromUrl(IMPORT_URL);
      await expect(form.bee.fileItem(importName).first()).toBeVisible({ timeout: 30_000 });
      const popup = await form.bee.previewImage(IMG1_NAME);
      await popup.waitForLoadState();
      expect(popup.url()).toMatch(/\/html_upload\/img_.+\.png$/); // server đổi tên file khi lưu
      await popup.close();
      await form.bee.deleteImage(importName);
      await expect(form.bee.fileItem(importName)).toHaveCount(0);
      await form.bee.insertImage(IMG1_NAME);
      // Cài nút ngay trước 保存: thao tác ファイル マネージャ sau đó có lúc làm mất Url của nút
      if (!f.useDefault) await form.bee.setButton(BUTTON.text, BUTTON.url);
      await form.bee.saveAndClose();

      bodyAtCreate = norm(await form.htmlBodyText());
      if (!f.useDefault) {
        const html = await form.htmlBodyHtml();
        expect(bodyAtCreate).toContain(`${mergeText} 様`);
        expect(bodyAtCreate).toContain(ALPHA);
        for (const url of LINKS) expect(html).toContain(`href="${url}`);
        expect(html).toContain(`href="${BUTTON.url}"`);
        expect(bodyAtCreate).toContain(BUTTON.text);
        if (!dbless) expect(html).toContain(SPECIAL_LINK.link);
      }
      await form.submit();
      await expect(page.locator('th', { hasText: 'メール形式' }).first()).toBeVisible(); // về「メールテンプレート」
    });

    // Thứ tự bước theo tab gốc「11. メールテンプレート」: 新規登録 → 編集 → 閲覧 → 一覧 (メール形式)
    await test.step(`${f.no}.2 編集 template`, async () => {
      await list.openView(name);
      await view.clickEdit();
      expect(norm(await form.htmlBodyText())).toBe(bodyAtCreate);
      if (f.useDefault) await form.bee.chooseDefaultTemplate(DESIGN_EDIT);
      else {
        await form.bee.open();
        await form.bee.editFirstText(`EDITED ${stamp}`);
        await form.bee.deleteBlock('ディバイダ');
        await form.bee.saveAndClose();
      }
      bodyAfterEdit = norm(await form.htmlBodyText());
      expect(bodyAfterEdit).not.toBe(bodyAtCreate);
      await form.submit();
      await expect(page.getByText('テンプレートを編集しました。')).toBeVisible(); // về「メールテンプレート」
      await expect(list.row(name)).toBeVisible();
    });

    await test.step(`${f.no}.3 Màn hình 閲覧: PCプレビュー → コピー → 編集`, async () => {
      await list.openView(name);
      expect(norm(await view.htmlBodyText())).toBe(bodyAfterEdit);
      await view.openPcPreview();
      await view.closeDialog();
      await expect(page).toHaveURL(/action=ViewTemplate/);

      await view.clickCopy();
      await form.expectBeeSelected();
      expect(norm(await form.htmlBodyText())).toBe(bodyAfterEdit);
      await form.rename(copyName);
      await form.submit();
      await expect(list.row(copyName)).toBeVisible();

      await list.openView(name);
      await view.clickEdit();
      expect(norm(await form.htmlBodyText())).toBe(bodyAfterEdit);
      await list.open(); // rời màn hình 編集, không lưu
    });

    await test.step(`${f.no}.4 Danh sách: cột メール形式`, async () => {
      expect(await list.mailFormatOf(name)).toBe(RESPONSIVE);
      expect(await list.mailFormatOf(copyName)).toBe(RESPONSIVE);
    });
  });
}
