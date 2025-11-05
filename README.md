# dn-creator-gas - Daily Note Creator

Obsidianのデイリーノートを自動作成し、WebDAV経由で同期するGoogle Apps Script (GAS) プロジェクトです。

## 🎯 概要

このプロジェクトは、元のGitHub Actions版 `daily_note_creator` をGoogle Apps Scriptで完全に再現したものです。GAS版を使用することで、**GitHub Actionsの実行時間制限を回避**し、**より柔軟なスケジューリング**が可能になります。

## 📁 プロジェクト構成

```
dn-creator-gas-pub/
├── Code.gs              # メインのGASスクリプト
└── README.md            # このファイル
```

## ✨ 主な機能

- **テンプレートベースのデイリーノート作成**: カスタムテンプレートに対応
- **WebDAV統合**: WebDAV経由でObsidianファイルを直接同期
- **複数WebDAV対応**: 最大2つのWebDAVで同時にデイリーノートを作成
- **前日の未完了タスク引き継ぎ**: 前日のタスクを自動で引き継ぎ
- **日本語曜日対応**: 日本語の曜日表示に対応
- **柔軟な設定**: ファイル名フォーマット、テンプレートパス、サブディレクトリなどをカスタマイズ可能
- **エラーハンドリング**: 堅牢なエラー処理とログ出力
- **自動実行**: 時間ベースのトリガーで自動実行（毎日午前0時5分）

## 🚀 セットアップ手順

### 1. Google Apps Scriptプロジェクトの作成

1. [Google Apps Script](https://script.google.com/) にアクセス
2. 「新しいプロジェクト」をクリック
3. プロジェクト名を `dn-creator-gas` に変更

### 2. スクリプトの配置

1. `Code.gs` ファイルの内容を削除
2. このリポジトリの `Code.gs` の内容をコピー&ペースト

### 3. 設定の変更

`Code.gs`の冒頭で以下を設定（定数として直接定義）：

#### 1つ目のWebDAV設定

```javascript
const WEBDAV_URL = 'https://your-webdav-server.com/dav/';
const WEBDAV_USERNAME = 'your-username';
const WEBDAV_PASSWORD = 'your-password';
const VAULT_PATH = '';
const TEMPLATE_PATH = 'your-obsidian-vault/🔒️Private/meta/templates/daily_note_template.md';
const DAILY_NOTES_PATH = 'your-obsidian-vault/🔒️Private/📅Daily Note';
```

#### 2つ目のWebDAV設定（オプション）

```javascript
const WEBDAV_URL_2 = 'https://your-webdav-server2.com/dav/';
const WEBDAV_USERNAME_2 = 'your-username2';
const WEBDAV_PASSWORD_2 = 'your-password2';
const VAULT_PATH_2 = '';
const TEMPLATE_PATH_2 = 'vault2/templates/daily_note_template.md';
const DAILY_NOTES_PATH_2 = 'vault2/DailyNote';
```

#### 共通設定

```javascript
const TIMEZONE = 'Asia/Tokyo';
const FILE_NAME_FORMAT = 'YYYY-MM-DD';
const ENABLE_INHERITED_TASKS = true; // 前日の未完了タスクを引き継ぐか
```

### 4. テンプレートファイルの準備

Obsidian Vaultに以下のようなテンプレートファイルを作成してください：

```markdown
# {{date}}

## 今日の目標
- 

## 今日やったこと
- 

## 学んだこと
- 

## 明日やること
- 

## メモ
- 

---
作成日時: {{datetime}}
```

### 5. 利用可能な変数

テンプレート内で以下の変数を使用できます：

- `{{date}}` - YYYY-MM-DD形式の日付
- `{{datetime}}` - YYYY-MM-DD HH:mm:ss形式の日時
- `{{day}}` - 曜日（日本語）
- `{{japanese-date}}` - YYYY年MM月DD日形式の日付
- `{{title}}` - Daily Note - YYYY-MM-DD形式のタイトル
- `{{inherited-tasks}}` - 前日からの引き継ぎタスク

### 6. 初回テスト実行

1. スクリプトエディタで `testConfig()` 関数を実行（設定の検証）
2. `testFileNameGeneration()` 関数を実行（ファイル名生成の確認）
3. `testFileExistence()` 関数を実行（ファイル存在チェックの確認）
4. `testWebDAVConnection()` 関数を実行してWebDAV接続をテスト
5. `runManualCreate()` 関数を実行して手動作成をテスト

### 7. 自動実行の設定

1. スクリプトエディタで「トリガー」をクリック
2. 「トリガーを追加」をクリック
3. 以下の設定を行う：
   - **実行する関数**: `createDailyNotes`
   - **イベントソース**: `時間主導型`
   - **時間ベースのトリガーのタイプ**: `日タイマー`
   - **時刻を選択**: `午前0時5分` (または任意の時刻)

## 📝 出力形式

デイリーノートは以下の形式で作成されます：

**ファイル名:** `📅2025-10-26(日).md`

**特徴:**
- 📅 絵文字 + YYYY-MM-DD形式の日付 + 日本語曜日
- 既存ファイルがある場合、自動的にスキップ（上書きしません）
- 日本時間（Asia/Tokyo）で処理されます

**内容例:**
```markdown
# 2025-10-26

## 今日の目標
- 

## 今日やったこと
- 

## 学んだこと
- 

## 明日やること
- 

## メモ
- 

### 前日からの引き継ぎタスク
- [ ] 未完了のタスク1
- [ ] 未完了のタスク2

---
作成日時: 2025-10-26 13:52:21
```

## 🔧 カスタマイズ

### ファイル名フォーマットの変更

`FILE_NAME_FORMAT` プロパティでファイル名をカスタマイズできます：

```javascript
// 例: 2024-01-15-daily.md
FILE_NAME_FORMAT: "YYYY-MM-DD-daily"

// 例: 2024年1月15日_月曜日.md
FILE_NAME_FORMAT: "YYYY年MM月DD日_曜日"
```

### テンプレートの変更

`TEMPLATE_PATH` でテンプレートファイルを変更：

```javascript
// 例: カスタムテンプレート
TEMPLATE_PATH: "Templates/My Custom Template.md"

// 例: 2つ目のWebDAV用テンプレート
TEMPLATE_PATH_2: "Templates/Daily Template 2.md"
```

### 引き継ぎタスクの無効化

`ENABLE_INHERITED_TASKS` で引き継ぎタスク機能を無効化：

```javascript
// 引き継ぎタスクを無効化
ENABLE_INHERITED_TASKS: "false"
```

## 🛠️ 使用方法

### 手動実行

スクリプトエディタで `runManualCreate()` 関数を実行：

```javascript
function runManualCreate() {
  return createDailyNotes();
}
```

### 自動実行

設定したトリガーにより、指定した時刻に自動実行されます。

### 設定の確認

`testConfig()` 関数で現在の設定を確認できます：

```javascript
function testConfig() {
  // 設定の検証と表示
}
```

### ファイル名生成のテスト

`testFileNameGeneration()` 関数でファイル名の生成を確認できます：

```javascript
function testFileNameGeneration() {
  // ファイル名生成のプレビューと確認
}
```

### ファイル存在チェックのテスト

`testFileExistence()` 関数でファイルの存在チェックを確認できます：

```javascript
function testFileExistence() {
  // 既存ファイルの確認
}
```

### WebDAV接続のテスト

`testWebDAVConnection()` 関数でWebDAV接続をテストできます：

```javascript
function testWebDAVConnection() {
  // WebDAV接続のテスト
}
```

## 📊 コスト比較

| 項目 | GitHub Actions | Google Apps Script |
|------|---------------|-------------------|
| **実行時間制限** | 6時間/月（無料） | **6分/実行** |
| **スケジューリング** | cron式 | **GASトリガー** |
| **設定管理** | GitHub Secrets | **スクリプトプロパティ** |
| **ログ** | GitHub Actions | **GASログ** |
| **メンテナンス** | GitHub管理 | **GAS管理** |

## 🔍 トラブルシューティング

### よくある問題

#### 1. WebDAV接続エラー
- WebDAVのURL、ユーザー名、パスワードを確認
- WebDAVサーバーがアクセス可能か確認
- ネットワーク接続を確認

#### 2. テンプレートが見つからない
- `TEMPLATE_PATH` が正しく設定されているか確認
- テンプレートファイルがObsidian Vault内に存在するか確認
- テンプレートが見つからない場合、デフォルトテンプレートが使用されます

#### 3. ファイルが作成されない / 既存ファイルについて
- `DAILY_NOTES_PATH` フォルダが存在するか確認
- **既存のファイルがある場合、自動的にスキップされます**（上書きしません）
- ログに「📅 デイリーノートは既に存在します」と表示されます
- WebDAVの書き込み権限があるか確認
- 204 No Contentステータスコードも成功として扱われます

#### 4. 引き継ぎタスクが動作しない
- `ENABLE_INHERITED_TASKS` が `true` に設定されているか確認
- 前日のデイリーノートが存在するか確認
- 前日のデイリーノートに未完了タスク（`- [ ]`）が含まれているか確認

### ログの確認

GASの実行ログは以下の手順で確認できます：

1. スクリプトエディタで「実行」をクリック
2. 「表示」→「ログ」をクリック
3. 実行ログを確認

### デバッグ方法

1. `testConfig()` 関数で設定を確認
2. `testWebDAVConnection()` 関数でWebDAV接続をテスト
3. `runManualCreate()` 関数で手動実行
4. ログでエラーの詳細を確認

## 🔒 セキュリティ考慮事項

- WebDAVパスワードは強力なものを使用
- スクリプトプロパティは適切に管理
- 必要に応じてGASスクリプトの実行権限を制限

## 📈 パフォーマンス

- **実行時間**: 通常1-3分以内
- **メモリ使用量**: 最小限
- **WebDAV制限**: WebDAVサーバーの制限内で動作
- **複数WebDAV**: 並列処理で効率的に実行

## 🆚 GitHub Actions版との比較

| 機能 | GitHub Actions版 | GAS版 |
|------|-----------------|-------|
| **実行時間制限** | 6時間/月（無料） | **6分/実行** |
| **スケジューリング** | cron式 | **GASトリガー** |
| **設定管理** | GitHub Secrets | **スクリプトプロパティ** |
| **ログ** | GitHub Actions | **GASログ** |
| **メンテナンス** | GitHub管理 | **GAS管理** |
| **複数WebDAV** | 対応 | **対応** |
| **引き継ぎタスク** | 対応 | **対応** |

## 📞 サポート

問題が発生した場合は、以下の情報を含めて報告してください：

- 実行した関数名
- エラーメッセージ
- 設定したスクリプトプロパティ（パスワード以外）
- 実行日時

## 📄 ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## 🔄 更新履歴

- **v1.0.0** (2024-01-XX): 初回リリース
  - GitHub Actions版の完全再現
  - WebDAV統合
  - 複数WebDAV対応
  - 引き継ぎタスク機能
  - 日本語曜日対応
  - 自動実行機能

---

**注意**: このGAS版は元のGitHub Actions版と同等の機能を提供し、より柔軟なスケジューリングが可能になります。移行を検討する際は、まず手動実行でテストを行い、問題がないことを確認してから自動実行を設定してください。

