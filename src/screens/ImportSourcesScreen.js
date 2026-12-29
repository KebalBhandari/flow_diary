import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { type } from "../config/theme";
import useTheme from "../store/themeStore";
import { PAGE_EDGE } from "../components/SectionHeader";
import { SearchField } from "../components/SearchField";
import { Group, StackHeader } from "../components/ui";
import { ImportSourceRow } from "../components/ImportSourceRow";
import { searchApps } from "../utils/importSources";

const ImportSourcesScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const [search, setSearch] = useState("");
  const found = searchApps(search);

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <StackHeader title="Import from an app" onBack={() => navigation.goBack()} />
      <SearchField value={search} onChangeText={setSearch} placeholder="Search by app or file type" style={styles.search} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {found.length ? (
          <Group>
            {found.map((source) => (
              <ImportSourceRow key={source.id} source={source} navigation={navigation} />
            ))}
          </Group>
        ) : (
          <Text style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>
            {`No app matches "${search.trim()}". If yours can export a CSV file, go back and choose Spreadsheet or Flow Diary CSV.`}
          </Text>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  search: { marginHorizontal: PAGE_EDGE, marginTop: 8, marginBottom: 16 },
  content: { paddingBottom: 48 },
  empty: { fontFamily: type.ui, fontSize: 14, lineHeight: 21, textAlign: "center", marginHorizontal: 32, marginTop: 24 },
});

export default ImportSourcesScreen;
