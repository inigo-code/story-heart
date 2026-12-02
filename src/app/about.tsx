import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { Pressable, View } from 'react-native';

import { HEART_APPS_HOME, OTHER_HEART_APPS } from '@/lib/heartAppsList';
import { PROBLEM_EMAIL, reportProblem } from '@/lib/problemReport';
import { WHATS_NEW } from '@/lib/whatsNew';
import { Group, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import { K, R, lift } from '@/ui/theme';
import { toast } from '@/ui/toast';

const ICON = require('../../assets/icon.png');
const LOGO = require('../../assets/heart-apps.png');

// About: the app, What's new, the Heart Apps card, the sources' credits, and Report a problem.

export default function About() {
  return (
    <Page title="About">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Image source={ICON} style={{ width: 88, height: 88, borderRadius: 22 }} accessibilityIgnoresInvertColors />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ alignSelf: 'flex-start', backgroundColor: K.madderSoft, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
            <T v="small" color={K.madder} style={{ letterSpacing: 0.8 }}>
              A HEART APP
            </T>
          </View>
          <T v="title">Story Heart</T>
          <T v="meta" color={K.ink2}>
            {`Version ${Constants.expoConfig?.version ?? ''} · made by Inigo`}
          </T>
        </View>
      </View>
      <T v="body" color={K.ink2}>
        A diary for everything you read and listen to, with a free library inside it. Free, with an optional Premium. No
        ads, no tracking.
      </T>

      <SectionHead title="What's new" />
      <View style={{ gap: 8 }}>
        {WHATS_NEW.lines.map((l) => (
          <View key={l} style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: K.indigo, marginTop: 8 }} />
            <T v="body" color={K.ink2} style={{ flex: 1 }}>
              {l}
            </T>
          </View>
        ))}
      </View>

      <SectionHead title="Heart Apps" />
      <View style={[{ backgroundColor: K.card, borderRadius: R.card, padding: 16, gap: 12 }, lift]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image source={LOGO} style={{ width: 48, height: 48, borderRadius: 12 }} />
          <View style={{ flex: 1 }}>
            <T v="label">Heart Apps</T>
            <T v="meta" color={K.ink2}>
              Android apps by Inigo. No ads, no tracking.
            </T>
          </View>
        </View>
        {OTHER_HEART_APPS.map((a) => (
          <Pressable
            key={a.name}
            onPress={() => Linking.openURL(a.url)}
            accessibilityRole="link"
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 10, backgroundColor: pressed ? K.indigoSoft : K.ground })}>
            <Image source={a.icon} style={{ width: 40, height: 40, borderRadius: 10 }} />
            <View style={{ flex: 1 }}>
              <T v="label">{a.name}</T>
              <T v="meta" color={K.ink2}>
                {a.tagline}
              </T>
            </View>
            <Icon name="open-in-new" size={16} color={K.mute} />
          </Pressable>
        ))}
        <Pressable
          onPress={() => Linking.openURL(HEART_APPS_HOME)}
          accessibilityRole="link"
          style={{ alignSelf: 'flex-start', borderRadius: R.pill, backgroundColor: K.indigoSoft, paddingHorizontal: 16, paddingVertical: 9 }}>
          <T v="label" color={K.indigo} style={{ fontSize: 14 }}>
            All Heart Apps
          </T>
        </Pressable>
      </View>

      <Group style={{ marginTop: 8 }}>
        <Row
          icon="mail-outline"
          title={PROBLEM_EMAIL}
          sub="Write to Inigo"
          divider={false}
          external
          onPress={() => Linking.openURL(`mailto:${PROBLEM_EMAIL}?subject=Story%20Heart`)}
        />
        <Row
          icon="flag"
          title="Report a problem"
          sub="Opens an email with the app version, phone model and recent errors. Nothing from your diary."
          onPress={() => void reportProblem().then((opened) => opened || toast(`No email app found. Write to ${PROBLEM_EMAIL}`))}
        />
      </Group>
    </Page>
  );
}
