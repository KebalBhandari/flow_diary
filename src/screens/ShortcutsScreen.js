import useHomeLayout from "../store/homeLayoutStore";
import { MAX_SHORTCUTS, SHORTCUTS } from "../config/shortcuts";
import { LayoutEditor } from "../components/LayoutEditor";

const ShortcutsScreen = ({ navigation }) => {
  const { shortcutOrder, shortcuts, setShortcutOrder, toggleShortcut, resetShortcuts } = useHomeLayout();
  const full = shortcuts.length >= MAX_SHORTCUTS;

  return (
    <LayoutEditor
      title="Shortcuts"
      hint={`${shortcuts.length} of ${MAX_SHORTCUTS} chosen. ${full ? "Turn one off to choose another." : "Turn on the ones you want on Home, and drag the handles to reorder them."}`}
      items={shortcutOrder.map((key) => SHORTCUTS.find((x) => x.key === key))}
      isOn={(key) => shortcuts.includes(key)}
      canTurnOn={!full}
      onToggle={toggleShortcut}
      onOrder={setShortcutOrder}
      onReset={resetShortcuts}
      onBack={() => navigation.goBack()}
    />
  );
};

export default ShortcutsScreen;
