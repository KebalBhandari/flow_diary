import useHomeLayout, { HOME_SECTIONS } from "../store/homeLayoutStore";
import { LayoutEditor } from "../components/LayoutEditor";

const HomeLayoutScreen = ({ navigation }) => {
  const { order, hidden, setOrder, toggle, reset } = useHomeLayout();

  return (
    <LayoutEditor
      title="Home screen"
      hint="Total balance and shortcuts always stay at the top. Drag the handles to reorder the rest, or turn off what you don't need."
      note="Alerts, credit cards and net worth only appear when there is something to show. Wide screens keep two columns."
      items={order.map((key) => HOME_SECTIONS.find((x) => x.key === key))}
      isOn={(key) => !hidden.includes(key)}
      onToggle={toggle}
      onOrder={setOrder}
      onReset={reset}
      onBack={() => navigation.goBack()}
    />
  );
};

export default HomeLayoutScreen;
