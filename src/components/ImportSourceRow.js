import { Row } from "./ui";

export const ImportSourceRow = ({ source, navigation }) => (
  <Row
    icon={source.icon}
    tone="moss"
    label={source.name}
    value={source.files}
    onPress={() => navigation.navigate("ImportScreen", { source: source.id })}
  />
);
