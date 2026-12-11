// 縮尺・色・大きさなどの調整値をまとめる
export const CONFIG = {
  // 背景色
  backgroundColor: 0x000000,

  // ボール
  ball: {
    radius: 20, // 半径（px）
    color: 0xffffff, // 色
  },

  // 光の速さ（km/s）
  lightSpeedKmPerSec: 299792.458,

  // 地球1周の長さ（km）
  earthCircumferenceKm: 40075,

  // 光エネルギーの表示
  chargeText: {
    fontSize: 24, // 文字の大きさ（px）
    color: 0xffffff, // 文字の色
    marginTop: 20, // 画面上端からの距離（px）
  },
};
