import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { Pressable, View } from 'react-native';

import { HEART_APPS_HOME, OTHER_HEART_APPS } from '@/lib/heartAppsList';
import { PROBLEM_EMAIL, reportProblem } from '@/lib/problemReport';
import { WHATS_NEW } from '@/lib/whatsNew';
import { Rise } from '@/ui/motion';
import { Group, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

const ICON = require('../../assets/icon.png');
const LOGO = require('../../assets/heart-apps.png');

// About: the app, What's new, the Heart Apps card, the sources' credits, and Report a problem.

export default function About() {
  return (
    <Page>
      <Rise i={0} style={{ alignItems: 'center', paddingHorizontal: GUTTER, marginTop: 8 }}>
        <Image source={ICON} style={{ width: 104, height: 104, borderRadius: 26 }} accessibilityIgnoresInvertColors />
        <View style={{ marginTop: 16, backgroundColor: C.flameSoft, borderRadius: R.pill, paddingHorizontal: 11, paddingVertical: 4 }}>
          <T v="small" color="#B4561A" style={{ letterSpacing: 1 }}>
            A HEART APP
          </T>
        </View>
        <T v="display" style={{ marginTop: 10 }}>
          Story Heart
        </T>
        <T v="meta" color={C.ink2} style={{ marginTop: 4 }}>
          {`Version ${Constants.expoConfig?.version ?? ''} · made by Inigo`}
        </T>
        <T v="body" color={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>
          Everything you read and listen to, in one place, with a free library inside it. Free, with an optional Premium.
          No ads, no tracking.
        </T>
      </Rise>

      <Rise i={1} style={{ marginTop: 28 }}>
        <SectionHead title="What’s new" />
        <View style={{ paddingHorizontal: GUTTER, marginTop: 10, gap: 8 }}>
          {WHATS_NEW.lines.map((l) => (
            <View key={l} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.flame, marginTop: 8 }} />
              <T v="body" color={C.ink2} style={{ flex: 1 }}>
                {l}
              </T>
            </View>
          ))}
        </View>
      </Rise>

      <Rise i={2} style={{ marginTop: 28 }}>
        <SectionHead title="Heart Apps" />
        <View style={{ marginHorizontal: GUTTER, marginTop: 12, backgroundColor: C.band, borderRadius: R.card, padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Image source={LOGO} style={{ width: 46, height: 46, borderRadius: 12 }} />
            <View style={{ flex: 1 }}>
              <T v="label">Heart Apps</T>
              <T v="meta" color={C.ink2}>
                Android apps by Inigo. No ads, no tracking.
              </T>
            </View>
          </View>
          {OTHER_HEART_APPS.map((a) => (
            <Pressable
              key={a.name}
              onPress={() => Linking.openURL(a.url)}
              accessibilityRole="link"
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: 10, backgroundColor: pressed ? C.press : C.white })}>
              <Image source={a.icon} style={{ width: 40, height: 40, borderRadius: 10 }} />
              <View style={{ flex: 1 }}>
                <T v="label">{a.name}</T>
                <T v="meta" color={C.ink2}>
                  {a.tagline}
                </T>
              </View>
              <Icon name="open-in-new" size={16} color={C.mute} />
            </Pressable>
          ))}
          <Pressable onPress={() => Linking.openURL(HEART_APPS_HOME)} accessibilityRole="link" style={{ alignSelf: 'flex-start', borderRadius: R.pill, backgroundColor: C.ink, paddingHorizontal: 16, paddingVertical: 9, marginTop: 2 }}>
            <T v="label" color={C.white} style={{ fontSize: 14 }}>
              All Heart Apps
            </T>
          </Pressable>
        </View>
      </Rise>

      <Rise i={3} style={{ marginTop: 22 }}>
        <Group>
          <Row icon="mail-outline" title={PROBLEM_EMAIL} sub="Write to Inigo" divider={false} external onPress={() => Linking.openURL(`mailto:${PROBLEM_EMAIL}?subject=Story%20Heart`)} />
          <Row
            icon="flag"
            title="Report a problem"
            sub="Opens an email with the app version, phone model and recent errors. Nothing from your diary."
            onPress={() => void reportProblem().then((opened) => opened || toast(`No email app found. Write to ${PROBLEM_EMAIL}`))}
          />
        </Group>
      </Rise>
    </Page>
  );
}
