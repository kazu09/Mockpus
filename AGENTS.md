# createJsonTool の開発メモ

- API追加時は docs/api-definition.md と prompts/create-api.md を参照し、対象の projects/<名前>/ に定義とレスポンス例を追加する。
- アプリ固有の処理を src/ に書かない。選択値は settings/*.yaml、複数操作の切り替えは scenarios/*.yaml に記述する。
- テストデータには架空の値を使い、トークンや個人情報をコミットしない。
- API変更の確認には npm run validate -- --project <名前> を使用する。共通処理を変更した場合は npm run check と npm test で確認する。ポートを開けない環境では npm run test:core で設定処理を検証できる。