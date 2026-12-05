// The splash in the reader's chosen look: Android 12 and later draw the splash before any of the app's code runs, from
// the phone's light or dark mode, so a reader who chose Dark on a light phone (or Light on a dark one) saw a white
// splash flash into the dark app. Android keeps a per-app night mode across launches (UiModeManager, API 31+), so
// MainApplication reads the Appearance setting from the app's kv-store (settings.ts, the `settings` row of
// ExpoSQLiteStorage) and hands it to Android at every start: the next splash is drawn in that look.
const { withMainApplication } = require('expo/config-plugins');

const IMPORTS = `import android.app.UiModeManager
import android.database.sqlite.SQLiteDatabase
import android.os.Build
import org.json.JSONObject
`;

const METHOD = `
  // Story Heart (plugins/withAppearanceAtStart.js): the splash in the look the reader chose.
  private fun applyChosenAppearance() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
    try {
      val file = java.io.File(filesDir, "SQLite/ExpoSQLiteStorage")
      var look = "system"
      if (file.exists()) {
        SQLiteDatabase.openDatabase(file.path, null, SQLiteDatabase.OPEN_READONLY).use { db ->
          db.rawQuery("SELECT value FROM storage WHERE key = 'settings'", null).use { c ->
            if (c.moveToFirst()) look = JSONObject(c.getString(0)).optString("appearance", "system")
          }
        }
      }
      val mode = when (look) {
        "dark" -> UiModeManager.MODE_NIGHT_YES
        "light" -> UiModeManager.MODE_NIGHT_NO
        else -> UiModeManager.MODE_NIGHT_AUTO
      }
      (getSystemService(UI_MODE_SERVICE) as UiModeManager).setApplicationNightMode(mode)
    } catch (e: Exception) {
      // The splash follows the phone's mode, as before.
    }
  }
`;

module.exports = function withAppearanceAtStart(config) {
  return withMainApplication(config, (c) => {
    let src = c.modResults.contents;
    if (src.includes('withAppearanceAtStart')) return c;
    if (c.modResults.language !== 'kt') throw new Error('withAppearanceAtStart: MainApplication is not Kotlin');
    src = src.replace(/^(package [^\n]+\n)/, `$1${IMPORTS}`);
    const call = 'super.onCreate()';
    if (!src.includes(call)) throw new Error('withAppearanceAtStart: super.onCreate() not found in MainApplication');
    src = src.replace(call, `${call}\n    applyChosenAppearance()`);
    const end = src.lastIndexOf('}');
    c.modResults.contents = src.slice(0, end) + METHOD + src.slice(end);
    return c;
  });
};
