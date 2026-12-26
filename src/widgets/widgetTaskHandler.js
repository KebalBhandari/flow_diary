import { readSnapshot } from "./widgetData";
import { renderWidgetByName } from "./renderWidget";

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }) {
  if (widgetAction === "WIDGET_DELETED") return;
  const snap = await readSnapshot();
  renderWidget(renderWidgetByName(widgetInfo.widgetName, snap, widgetInfo));
}
