import { createElement } from 'react';
import { PixelRatio, TurboModuleRegistry } from 'react-native';
import type { WidgetInfo, WidgetTaskHandlerProps } from 'react-native-android-widget';

import { readingSnapshot } from './reading';

// The home-screen widget (react-native-android-widget, patched as in Watch Heart: patches/). An app installed before the
// widget came gets this code over the air without the widget's native half, so nothing of the library is loaded there.

const NAME = 'Reading';
const here = () => !!TurboModuleRegistry.get('AndroidWidget');
// Loaded only where its native half is: it throws without.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const lib = () => require('react-native-android-widget') as typeof import('react-native-android-widget');

const draw = (info: WidgetInfo) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ReadingWidget } = require('./ReadingWidget') as typeof import('./ReadingWidget');
  return createElement(ReadingWidget, { r: readingSnapshot(), width: info.width, height: info.height, type: PixelRatio.getFontScale() });
};

/** Android asks for the widget when it's added or resized, and every few hours (a new day changes Sudar's words). */
async function onTask(p: WidgetTaskHandlerProps) {
  if (p.widgetInfo.widgetName !== NAME || p.widgetAction === 'WIDGET_DELETED' || p.widgetAction === 'WIDGET_CLICK') return;
  p.renderWidget(draw(p.widgetInfo));
}

/** From the app's entry (index.ts): Android can ask with the app closed. */
export function registerWidgets() {
  if (here()) lib().registerWidgetTaskHandler(onTask);
}

/** Draw the widgets on the home screen again. Never throws. */
export async function updateWidgets(): Promise<void> {
  if (!here()) return;
  await lib()
    .requestWidgetUpdate({ widgetName: NAME, renderWidget: draw })
    .catch(() => {});
}

/** Whether this app has the widget. */
export const hasWidget = here;

/** Android's own "Add to home screen" sheet. False when the phone's launcher has none. */
export const addWidget = (): Promise<boolean> => (here() ? lib().requestPinWidget({ widgetName: NAME }).catch(() => false) : Promise.resolve(false));
