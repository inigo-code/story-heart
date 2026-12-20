import { View } from 'react-native';

import { collectionsIn } from '@/lib/catalog';
import { useSettings } from '@/lib/settings';
import { CollectionCard } from '@/ui/books';
import { Rise } from '@/ui/motion';
import { Later, Page, SectionHead } from '@/ui/parts';

// Every Little library, from Home's and Library's few: the English ones, then the Tamil ones, each a colour block.

export default function LittleLibraries() {
  const { langs } = useSettings();
  const all = collectionsIn(langs);
  const english = all.filter((c) => c.lang === 'en');
  const tamil = all.filter((c) => c.lang === 'ta');
  return (
    <Page title="Little libraries" sub="Hand-picked shelves, small enough to choose from">
      <Rise i={0} style={{ gap: 10, marginTop: 6 }}>
        {english.map((c, n) => (
          <CollectionCard key={c.id} c={c} i={n} />
        ))}
      </Rise>
      {tamil.length ? (
        <Later height={700}>
          <View style={{ marginTop: english.length ? 30 : 6, gap: 10 }}>
            {english.length ? <SectionHead title="In Tamil" style={{ marginBottom: 4 }} /> : null}
            {tamil.map((c, n) => (
              <CollectionCard key={c.id} c={c} i={english.length + n} />
            ))}
          </View>
        </Later>
      ) : null}
    </Page>
  );
}
