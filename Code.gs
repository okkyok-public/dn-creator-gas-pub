/**
 * Daily Note Creator - Google Apps Script Version
 * 
 * Obsidianのデイリーノートを自動作成し、WebDAV経由で同期するGASスクリプト
 * 
 * 主な機能:
 * - テンプレートベースのデイリーノート作成
 * - WebDAV経由でのObsidianファイル同期
 * - 複数WebDAV対応（最大2つ）
 * - 前日の未完了タスクの引き継ぎ
 * - 日本語曜日対応
 * - 自動実行（時間ベースのトリガー）
 */

// ============================================================================
// 設定項目
// ============================================================================

// 1つ目のWebDAV設定（メイン）
const WEBDAV_URL = 'https://your-webdav-server.com/dav/';
const WEBDAV_USERNAME = 'your-username';
const WEBDAV_PASSWORD = 'your-password';
const VAULT_PATH = '';
const TEMPLATE_PATH = 'your-obsidian-vault/path/to/template.md';
const DAILY_NOTES_PATH = 'your-obsidian-vault/path/to/daily-notes';

// 2つ目のWebDAV設定（オプション）
const WEBDAV_URL_2 = 'https://your-second-webdav-server.com/dav/';
const WEBDAV_USERNAME_2 = 'your-second-username';
const WEBDAV_PASSWORD_2 = 'your-second-password';
const VAULT_PATH_2 = '';
const TEMPLATE_PATH_2 = 'your-second-obsidian-vault/path/to/template.md';
const DAILY_NOTES_PATH_2 = 'your-second-obsidian-vault/path/to/daily-notes';

// 共通設定
const TIMEZONE = 'Asia/Tokyo';
const FILE_NAME_FORMAT = 'YYYY-MM-DD';
const ENABLE_INHERITED_TASKS = true;

/**
 * 設定を取得する
 * @returns {Object} 設定オブジェクト
 */
function getConfig() {
  return {
    // 1つ目のWebDAV設定（メイン）
    webdavUrl: WEBDAV_URL,
    webdavUsername: WEBDAV_USERNAME,
    webdavPassword: WEBDAV_PASSWORD,
    vaultPath: VAULT_PATH,
    templatePath: TEMPLATE_PATH,
    dailyNotesPath: DAILY_NOTES_PATH,
    
    // 2つ目のWebDAV設定（オプション）
    webdavUrl2: WEBDAV_URL_2,
    webdavUsername2: WEBDAV_USERNAME_2,
    webdavPassword2: WEBDAV_PASSWORD_2,
    vaultPath2: VAULT_PATH_2,
    templatePath2: TEMPLATE_PATH_2,
    dailyNotesPath2: DAILY_NOTES_PATH_2,
    
    // 共通設定
    timezone: TIMEZONE,
    fileNameFormat: FILE_NAME_FORMAT,
    enableInheritedTasks: ENABLE_INHERITED_TASKS
  };
}

/**
 * 設定を検証する
 * @param {Object} config 設定オブジェクト
 * @returns {Object} {valid: boolean, errors: string[]}
 */
function validateConfig(config) {
  const errors = [];
  
  // 1つ目のWebDAV設定の検証
  const required1 = ['webdavUrl', 'webdavUsername', 'webdavPassword'];
  for (const key of required1) {
    if (!config[key]) {
      errors.push(`1つ目のWebDAV設定が不足しています: ${key}`);
    }
  }
  
  // 2つ目のWebDAV設定の検証（オプション）
  const hasWebdav2 = config.webdavUrl2 || config.webdavUsername2 || config.webdavPassword2;
  if (hasWebdav2) {
    const required2 = ['webdavUrl2', 'webdavUsername2', 'webdavPassword2'];
    for (const key of required2) {
      if (!config[key]) {
        errors.push(`2つ目のWebDAV設定が不完全です: ${key}`);
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors: errors
  };
}

// ============================================================================
// 定数定義
// ============================================================================

/**
 * デフォルトテンプレート
 */
const DEFAULT_TEMPLATE = `# {{date}}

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
作成日時: {{datetime}}`;

/**
 * 日本語曜日マッピング
 */
const JAPANESE_WEEKDAYS = {
  0: '日', 1: '月', 2: '火', 3: '水', 4: '木', 5: '金', 6: '土'
};

/**
 * タスクセクションマーカー
 */
const TASK_SECTION_MARKERS = {
  START: '## ✅ 今日のタスク',
  INCOMPLETE_TASK_PATTERN: /^- \[ \]/
};

// ============================================================================
// WebDAV 関連
// ============================================================================

/**
 * WebDAV経由でファイルを読み取る
 * @param {string} filePath ファイルパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {string|null} ファイル内容
 */
function readWebDAVFile(filePath, webdavUrl, username, password) {
  try {
    const url = webdavUrl.replace(/\/$/, '') + '/' + filePath.replace(/^\//, '');
    console.log(`📖 WebDAVファイルを読み取り中: ${url}`);
    
    const response = UrlFetchApp.fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': 'Basic ' + Utilities.base64Encode(username + ':' + password)
      }
    });
    
    if (response.getResponseCode() === 200) {
      console.log(`✅ WebDAVファイルの読み取り成功: ${filePath}`);
      return response.getContentText('UTF-8');
    } else {
      console.warn(`⚠️ WebDAVファイルの読み取り失敗: ${response.getResponseCode()}`);
      return null;
    }
    
  } catch (error) {
    console.error(`❌ WebDAVファイルの読み取りエラー: ${filePath}`, error);
    return null;
  }
}

/**
 * WebDAV経由でファイルを書き込む
 * @param {string} filePath ファイルパス
 * @param {string} content ファイル内容
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {boolean} 成功かどうか
 */
function writeWebDAVFile(filePath, content, webdavUrl, username, password) {
  try {
    const url = webdavUrl.replace(/\/$/, '') + '/' + filePath.replace(/^\//, '');
    console.log(`📝 WebDAVファイルを書き込み中: ${url}`);
    
    const response = UrlFetchApp.fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': 'Basic ' + Utilities.base64Encode(username + ':' + password),
        'Content-Type': 'text/plain; charset=utf-8'
      },
      payload: content
    });
    
    const statusCode = response.getResponseCode();
    
    // 201 Created, 200 OK, 204 No Content はすべて成功レスポンス
    if (statusCode === 201 || statusCode === 200 || statusCode === 204) {
      console.log(`✅ WebDAVファイルの書き込み成功: ${filePath} (${statusCode})`);
      return true;
    } else {
      console.error(`❌ WebDAVファイルの書き込み失敗: ${statusCode}`);
      return false;
    }
    
  } catch (error) {
    console.error(`❌ WebDAVファイルの書き込みエラー: ${filePath}`, error);
    return false;
  }
}

/**
 * WebDAVファイルが存在するかチェックする
 * @param {string} filePath ファイルパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {boolean} 存在するかどうか
 */
function webDAVFileExists(filePath, webdavUrl, username, password) {
  try {
    // GASではHEADメソッドがサポートされていないため、GETでファイルの存在を確認
    const url = webdavUrl.replace(/\/$/, '') + '/' + filePath.replace(/^\//, '');
    
    const response = UrlFetchApp.fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': 'Basic ' + Utilities.base64Encode(username + ':' + password)
      }
    });
    
    const statusCode = response.getResponseCode();
    const exists = statusCode === 200; // 200 OK の場合のみ存在とする
    
    console.log(`🔍 ファイル存在チェック: ${filePath} - Status: ${statusCode}, Exists: ${exists}`);
    
    return exists;
    
  } catch (error) {
    console.log(`🔍 ファイル存在チェックエラー: ${filePath} - ${error.message}`);
    return false;
  }
}

/**
 * WebDAVディレクトリが存在することを確認する
 * @param {string} dirPath ディレクトリパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {boolean} 成功かどうか
 */
function ensureWebDAVDirectoryExists(dirPath, webdavUrl, username, password) {
  try {
    // ディレクトリの存在確認（GASではHEADメソッドがサポートされていないため、GETを使用）
    const url = webdavUrl.replace(/\/$/, '') + '/' + dirPath.replace(/^\//, '') + '/';
    
    const response = UrlFetchApp.fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': 'Basic ' + Utilities.base64Encode(username + ':' + password)
      }
    });
    
    const statusCode = response.getResponseCode();
    
    if (statusCode === 200 || statusCode === 207) {
      console.log(`✅ WebDAVディレクトリの確認成功: ${dirPath}`);
      return true;
    } else {
      // ディレクトリが存在しない場合は無視（ファイルを作成時に自動生成される可能性がある）
      console.log(`📂 WebDAVディレクトリの確認: ${statusCode} (続行します)`);
      return true;
    }
    
  } catch (error) {
    // エラーが発生しても続行（ディレクトリは既に存在する可能性がある）
    console.log(`📂 WebDAVディレクトリの確認: エラー無視して続行`);
    return true;
  }
}

// ============================================================================
// ファイルパス生成
// ============================================================================

/**
 * デイリーノート用のファイル名を生成する
 * @param {Date} date 日付オブジェクト
 * @returns {string} 生成されたファイル名
 */
function generateFileName(date) {
  // 日本時間で日付を取得
  const dateStr = Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy-MM-dd');
  const weekday = JAPANESE_WEEKDAYS[date.getDay()];
  
  return `📅${dateStr}(${weekday}).md`;
}

/**
 * パスを正規化して余分なスラッシュを削除
 * @param {string} path 元のパス
 * @returns {string} 正規化されたパス
 */
function normalizePath(path) {
  return path.replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '');
}

/**
 * ベースパスを生成する（ファイル名なし）
 * @param {string} vaultPath ボルトパス
 * @param {string} dailyNotesPath デイリーノートフォルダパス
 * @returns {string} ベースパス
 */
function generateBasePath(vaultPath, dailyNotesPath) {
  let basePath;
  if (vaultPath) {
    basePath = normalizePath(`${vaultPath}/${dailyNotesPath}`);
  } else {
    basePath = normalizePath(dailyNotesPath);
  }
  return basePath;
}

/**
 * デイリーノート用の完全ファイルパスを生成する
 * @param {string} fileName ファイル名
 * @param {string} vaultPath ボルトパス
 * @param {string} dailyNotesPath デイリーノートフォルダパス
 * @returns {string} 完全ファイルパス
 */
function generateFilePath(fileName, vaultPath, dailyNotesPath) {
  const basePath = generateBasePath(vaultPath, dailyNotesPath);
  return `${basePath}/${fileName}`;
}

// ============================================================================
// テンプレート処理
// ============================================================================

/**
 * テンプレート変数を処理し、実際の値に置換する
 * @param {string} template テンプレート内容
 * @param {Date} date 日付オブジェクト
 * @param {string} inheritedTasksText 引き継ぎタスクのテキスト
 * @returns {string} 処理済みテンプレート内容
 */
function processTemplateVariables(template, date, inheritedTasksText = '') {
  // 日本時間で現在の時刻を取得
  const now = new Date();
  const nowStr = Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  
  // 日本時間で日付を処理
  const dateStr = Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy-MM-dd');
  const weekdaysJp = ['日', '月', '火', '水', '木', '金', '土'];
  const dayOfWeek = weekdaysJp[date.getDay()];
  const japaneseDate = Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy年MM月dd日');
  
  return template
    .replace(/\{\{date\}\}/g, dateStr)
    .replace(/\{\{datetime\}\}/g, nowStr)
    .replace(/\{\{day\}\}/g, dayOfWeek)
    .replace(/\{\{japanese-date\}\}/g, japaneseDate)
    .replace(/\{\{title\}\}/g, `Daily Note - ${dateStr}`)
    .replace(/\{\{inherited-tasks\}\}/g, inheritedTasksText);
}

/**
 * ノート内容から未完了タスクを抽出する
 * @param {string} noteContent ノートの内容
 * @returns {string[]} 未完了タスク行の配列
 */
function extractIncompleteTasks(noteContent) {
  if (!noteContent) return [];
  
  const lines = noteContent.split('\n');
  const incompleteTasks = [];
  let inTaskSection = false;
  
  for (const line of lines) {
    // 「今日のタスク」セクションの開始を検出
    if (line.includes(TASK_SECTION_MARKERS.START)) {
      inTaskSection = true;
      continue;
    }
    
    // 次のセクション（##で始まる行）が来たらタスクセクション終了
    if (inTaskSection && line.trim().startsWith('## ') && !line.includes('今日のタスク')) {
      break;
    }
    
    // タスクセクション内で未完了タスク（- [ ]）を検出
    if (inTaskSection && line.trim().match(TASK_SECTION_MARKERS.INCOMPLETE_TASK_PATTERN)) {
      incompleteTasks.push(line.trim());
    }
  }
  
  return incompleteTasks;
}

/**
 * 未完了タスクから引き継ぎタスクテキストを生成する
 * @param {string[]} incompleteTasks 未完了タスク行の配列
 * @returns {string} フォーマット済み引き継ぎタスクテキスト
 */
function generateInheritedTasksText(incompleteTasks) {
  if (incompleteTasks.length === 0) return '';
  
  console.log(`前日から${incompleteTasks.length}個の未完了タスクが見つかりました`);
  return '\n### 前日からの引き継ぎタスク\n' + incompleteTasks.join('\n') + '\n';
}

// ============================================================================
// デイリーノート作成
// ============================================================================

/**
 * テンプレートファイルを読み込む
 * @param {string} templatePath テンプレートパス
 * @param {string} vaultPath ボルトパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {string} テンプレート内容
 */
function loadTemplate(templatePath, vaultPath, webdavUrl, username, password) {
  try {
    const templateFullPath = vaultPath ? `${vaultPath}/${templatePath}` : templatePath;
    console.log(`📋 テンプレートを読み込み中: ${templateFullPath}`);
    
    const templateContent = readWebDAVFile(templateFullPath, webdavUrl, username, password);
    if (templateContent) {
      return templateContent;
    } else {
      console.warn('⚠️ テンプレートが見つからないため、デフォルトテンプレートを使用します');
      return DEFAULT_TEMPLATE;
    }
  } catch (error) {
    console.error('❌ テンプレート読み込みエラー:', error);
    return DEFAULT_TEMPLATE;
  }
}

/**
 * 前日のデイリーノートを読み込む
 * @param {Date} date 現在の日付
 * @param {string} vaultPath ボルトパス
 * @param {string} dailyNotesPath デイリーノートパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @returns {string|null} 前日のノート内容またはnull
 */
function loadPreviousDayNote(date, vaultPath, dailyNotesPath, webdavUrl, username, password) {
  try {
    const previousDay = new Date(date);
    previousDay.setDate(date.getDate() - 1);
    
    const previousFileName = generateFileName(previousDay);
    const previousFilePath = generateFilePath(previousFileName, vaultPath, dailyNotesPath);
    
    console.log(`📋 前日のノートを読み込み中: ${previousFilePath}`);
    
    if (webDAVFileExists(previousFilePath, webdavUrl, username, password)) {
      const content = readWebDAVFile(previousFilePath, webdavUrl, username, password);
      return content;
    } else {
      console.log('📋 前日のノートが見つかりませんでした');
      return null;
    }
  } catch (error) {
    console.log(`📋 前日のノート読み込みエラー: ${error.message}`);
    return null;
  }
}

/**
 * テンプレートを処理する（前日のタスク引き継ぎを含む）
 * @param {string} template テンプレート内容
 * @param {Date} date 日付オブジェクト
 * @param {string} vaultPath ボルトパス
 * @param {string} dailyNotesPath デイリーノートパス
 * @param {string} webdavUrl WebDAV URL
 * @param {string} username ユーザー名
 * @param {string} password パスワード
 * @param {boolean} enableInheritedTasks 引き継ぎタスクを有効にするかどうか
 * @returns {string} 処理済みテンプレート内容
 */
function processTemplate(template, date, vaultPath, dailyNotesPath, webdavUrl, username, password, enableInheritedTasks) {
  let inheritedTasksText = '';
  
  if (enableInheritedTasks) {
    // 前日の未完了タスクを取得
    const previousDayContent = loadPreviousDayNote(date, vaultPath, dailyNotesPath, webdavUrl, username, password);
    const incompleteTasks = extractIncompleteTasks(previousDayContent);
    inheritedTasksText = generateInheritedTasksText(incompleteTasks);
  }
  
  // テンプレート変数を処理
  return processTemplateVariables(template, date, inheritedTasksText);
}

/**
 * デイリーノートを作成する
 * @param {Date} date デイリーノート用の日付
 * @param {Object} webdavConfig WebDAV設定
 * @returns {Object} 成功ステータスと詳細を含む結果オブジェクト
 */
function createDailyNote(date, webdavConfig) {
  try {
    const dateStr = Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy-MM-dd');
    console.log(`📅 ${dateStr}のデイリーノートを作成中...`);
    
    // テンプレートを読み込む
    const template = loadTemplate(
      webdavConfig.templatePath,
      webdavConfig.vaultPath,
      webdavConfig.webdavUrl,
      webdavConfig.username,
      webdavConfig.password
    );
    
    // テンプレートを処理する（前日のタスク引き継ぎを含む）
    const content = processTemplate(
      template,
      date,
      webdavConfig.vaultPath,
      webdavConfig.dailyNotesPath,
      webdavConfig.webdavUrl,
      webdavConfig.username,
      webdavConfig.password,
      webdavConfig.enableInheritedTasks
    );
    
    // ファイル名とパスを生成
    const fileName = generateFileName(date);
    const filePath = generateFilePath(fileName, webdavConfig.vaultPath, webdavConfig.dailyNotesPath);
    
    // ファイルが既に存在するかチェック
    if (webDAVFileExists(filePath, webdavConfig.webdavUrl, webdavConfig.username, webdavConfig.password)) {
      console.log(`📅 デイリーノートは既に存在します: ${filePath}`);
      return { success: true, message: 'ファイルは既に存在します', filePath };
    }
    
    // ディレクトリが存在することを確認
    const dirPath = generateBasePath(webdavConfig.vaultPath, webdavConfig.dailyNotesPath);
    ensureWebDAVDirectoryExists(dirPath, webdavConfig.webdavUrl, webdavConfig.username, webdavConfig.password);
    
    // ファイルを作成
    const success = writeWebDAVFile(filePath, content, webdavConfig.webdavUrl, webdavConfig.username, webdavConfig.password);
    
    if (success) {
      console.log(`✅ デイリーノートが正常に作成されました: ${filePath}`);
      return { success: true, message: 'デイリーノートが作成されました', filePath };
    } else {
      throw new Error('ファイルの書き込みに失敗しました');
    }
    
  } catch (error) {
    console.error('❌ デイリーノート作成エラー:', error);
    return { success: false, error: error.message };
  }
}

// ============================================================================
// メイン処理
// ============================================================================

/**
 * 複数のWebDAVでデイリーノートを作成する
 * @param {Date} date デイリーノート用の日付
 * @returns {Object} 成功ステータスと詳細を含む結果オブジェクト
 */
function createDailyNotesForAllWebDAVs(date = new Date()) {
  try {
    console.log('🚀 デイリーノート作成処理を開始します');
    
    const config = getConfig();
    
    // 設定の検証
    const validation = validateConfig(config);
    if (!validation.valid) {
      throw new Error(`設定エラー: ${validation.errors.join(', ')}`);
    }
    
    console.log('✅ 設定の検証が完了しました');
    
    const results = [];
    
    // 1つ目のWebDAVでデイリーノートを作成
    if (config.webdavUrl && config.webdavUsername && config.webdavPassword) {
      console.log('📅 1つ目のWebDAVでデイリーノートを作成中...');
      
      const webdavConfig1 = {
        webdavUrl: config.webdavUrl,
        username: config.webdavUsername,
        password: config.webdavPassword,
        vaultPath: config.vaultPath,
        templatePath: config.templatePath,
        dailyNotesPath: config.dailyNotesPath,
        enableInheritedTasks: config.enableInheritedTasks
      };
      
      const result1 = createDailyNote(date, webdavConfig1);
      results.push({ webdav: 1, ...result1 });
    } else {
      console.log('📅 1つ目のWebDAV設定が不完全なためスキップします');
    }
    
    // 2つ目のWebDAVでデイリーノートを作成
    if (config.webdavUrl2 && config.webdavUsername2 && config.webdavPassword2) {
      console.log('📅 2つ目のWebDAVでデイリーノートを作成中...');
      
      const webdavConfig2 = {
        webdavUrl: config.webdavUrl2,
        username: config.webdavUsername2,
        password: config.webdavPassword2,
        vaultPath: config.vaultPath2,
        templatePath: config.templatePath2,
        dailyNotesPath: config.dailyNotesPath2,
        enableInheritedTasks: config.enableInheritedTasks
      };
      
      const result2 = createDailyNote(date, webdavConfig2);
      results.push({ webdav: 2, ...result2 });
    } else {
      console.log('📅 2つ目のWebDAV設定が不完全なためスキップします');
    }
    
    if (results.length === 0) {
      throw new Error('有効なWebDAV設定が見つかりません');
    }
    
    console.log(`📊 処理結果: ${results.length}個のWebDAVで処理完了`);
    
    return { success: true, results };
    
  } catch (error) {
    console.error('❌ 複数WebDAVでのデイリーノート作成エラー:', error);
    return { success: false, error: error.message };
  }
}

/**
 * メインの同期処理
 * @returns {Object} 処理結果
 */
function createDailyNotes() {
  console.log('🚀 Daily Note Creator 処理を開始します');
  
  try {
    // 今日の日付でデイリーノートを作成
    const today = new Date();
    const result = createDailyNotesForAllWebDAVs(today);
    
    if (result.success) {
      console.log('✅ すべてのWebDAVでデイリーノートの作成が完了しました');
      result.results.forEach((res, index) => {
        if (res.success) {
          console.log(`✅ WebDAV ${res.webdav}: ${res.message}`, res.filePath);
        } else {
          console.error(`❌ WebDAV ${res.webdav}: ${res.error}`);
        }
      });
      
      const successCount = result.results.filter(r => r.success).length;
      const msg = `🎉 デイリーノート作成完了: ${successCount}/${result.results.length}個のWebDAVで成功`;
      console.log(`✅ ${msg}`);
      return { success: true, message: msg };
    } else {
      const msg = `❌ デイリーノート作成失敗: ${result.error}`;
      console.error(msg);
      return { success: false, message: msg };
    }
    
  } catch (error) {
    const msg = `❌ デイリーノート作成処理中にエラーが発生: ${error.message}`;
    console.error(msg, error);
    return { success: false, message: msg };
  }
}

// ============================================================================
// トリガー設定
// ============================================================================

/**
 * 時間ベースのトリガーを設定する
 * @param {string} cronExpression cron式（例: "5 0 * * *"）
 */
function setupTimeTrigger(cronExpression = "5 0 * * *") {
  // 既存のトリガーを削除
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === 'createDailyNotes') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // 新しいトリガーを作成（毎日午前0時5分）
  ScriptApp.newTrigger('createDailyNotes')
    .timeBased()
    .everyDays(1)
    .atHour(0) // 午前0時
    .nearMinute(5) // 5分
    .create();
  
  console.log(`✅ 時間ベースのトリガーを設定しました: ${cronExpression}`);
}

/**
 * 手動実行用の関数
 */
function runManualCreate() {
  return createDailyNotes();
}

/**
 * 設定のテスト用関数
 */
function testConfig() {
  try {
    const config = getConfig();
    console.log('📋 現在の設定:');
    console.log(`- WebDAV URL: ${config.webdavUrl ? '設定済み' : '未設定'}`);
    console.log(`- WebDAV Username: ${config.webdavUsername ? '設定済み' : '未設定'}`);
    console.log(`- WebDAV Password: ${config.webdavPassword ? '設定済み' : '未設定'}`);
    console.log(`- Vault Path: ${config.vaultPath}`);
    console.log(`- Template Path: ${config.templatePath}`);
    console.log(`- Daily Notes Path: ${config.dailyNotesPath}`);
    console.log(`- WebDAV URL 2: ${config.webdavUrl2 ? '設定済み' : '未設定'}`);
    console.log(`- Enable Inherited Tasks: ${config.enableInheritedTasks}`);
    
    const validation = validateConfig(config);
    if (validation.valid) {
      console.log('✅ 設定は有効です');
      return true;
    } else {
      console.log('❌ 設定に問題があります:', validation.errors);
      return false;
    }
  } catch (error) {
    console.error('❌ 設定のテスト中にエラーが発生:', error);
    return false;
  }
}

/**
 * WebDAV接続のテスト用関数
 */
function testWebDAVConnection() {
  const config = getConfig();
  
  // 1つ目のWebDAV接続テスト
  if (config.webdavUrl && config.webdavUsername && config.webdavPassword) {
    try {
      const testPath = config.vaultPath ? `${config.vaultPath}/test.txt` : 'test.txt';
      const success = writeWebDAVFile(testPath, 'Test content', config.webdavUrl, config.webdavUsername, config.webdavPassword);
      
      if (success) {
        console.log('✅ 1つ目のWebDAV接続テスト成功');
        
        const content = readWebDAVFile(testPath, config.webdavUrl, config.webdavUsername, config.webdavPassword);
        if (content === 'Test content') {
          console.log('✅ 1つ目のWebDAV読み取りテスト成功');
        } else {
          console.log('❌ 1つ目のWebDAV読み取りテスト失敗');
        }
      } else {
        console.log('❌ 1つ目のWebDAV接続テスト失敗');
      }
    } catch (error) {
      console.log('❌ 1つ目のWebDAV接続テストエラー:', error);
    }
  }
  
  // 2つ目のWebDAV接続テスト
  if (config.webdavUrl2 && config.webdavUsername2 && config.webdavPassword2) {
    try {
      const testPath = config.vaultPath2 ? `${config.vaultPath2}/test.txt` : 'test.txt';
      const success = writeWebDAVFile(testPath, 'Test content', config.webdavUrl2, config.webdavUsername2, config.webdavPassword2);
      
      if (success) {
        console.log('✅ 2つ目のWebDAV接続テスト成功');
        
        const content = readWebDAVFile(testPath, config.webdavUrl2, config.webdavUsername2, config.webdavPassword2);
        if (content === 'Test content') {
          console.log('✅ 2つ目のWebDAV読み取りテスト成功');
        } else {
          console.log('❌ 2つ目のWebDAV読み取りテスト失敗');
        }
      } else {
        console.log('❌ 2つ目のWebDAV接続テスト失敗');
      }
    } catch (error) {
      console.log('❌ 2つ目のWebDAV接続テストエラー:', error);
    }
  }
}

/**
 * ファイル存在チェックのテスト用関数
 */
function testFileExistence() {
  try {
    console.log('🧪 ファイル存在チェックテスト');
    console.log('================================');
    
    const config = getConfig();
    const today = new Date();
    const fileName = generateFileName(today);
    const filePath = generateFilePath(fileName, config.vaultPath, config.dailyNotesPath);
    
    console.log(`\n1つ目のWebDAVのファイル存在チェック:`);
    console.log(`ファイルパス: ${filePath}`);
    const exists1 = webDAVFileExists(filePath, config.webdavUrl, config.webdavUsername, config.webdavPassword);
    console.log(`結果: ${exists1 ? '存在します' : '存在しません'}`);
    
    if (config.webdavUrl2 && config.webdavUsername2 && config.webdavPassword2) {
      console.log(`\n2つ目のWebDAVのファイル存在チェック:`);
      const filePath2 = generateFilePath(fileName, config.vaultPath2, config.dailyNotesPath2);
      console.log(`ファイルパス: ${filePath2}`);
      const exists2 = webDAVFileExists(filePath2, config.webdavUrl2, config.webdavUsername2, config.webdavPassword2);
      console.log(`結果: ${exists2 ? '存在します' : '存在しません'}`);
    }
    
    console.log('\n✅ ファイル存在チェックテスト完了');
    
  } catch (error) {
    console.error('❌ ファイル存在チェックテストエラー:', error);
  }
}

/**
 * ファイル名生成のテスト用関数
 * 本日のファイル名がどのように生成されるかを表示します
 */
function testFileNameGeneration() {
  try {
    console.log('🧪 ファイル名生成テスト');
    console.log('================================');
    
    // 今日の日付
    const today = new Date();
    const todayFileName = generateFileName(today);
    console.log(`今日のファイル名: ${todayFileName}`);
    
    // 一週間分のファイル名を生成して表示
    console.log('\n📅 一週間分のファイル名プレビュー:');
    const testDate = new Date();
    for (let i = 0; i < 7; i++) {
      const date = new Date(testDate);
      date.setDate(testDate.getDate() + i);
      const fileName = generateFileName(date);
      const weekday = JAPANESE_WEEKDAYS[date.getDay()];
      console.log(`  ${fileName} (曜日: ${weekday})`);
    }
    
    console.log('\n✅ ファイル名生成テスト完了');
    return todayFileName;
    
  } catch (error) {
    console.error('❌ ファイル名生成テストエラー:', error);
    return null;
  }
}

