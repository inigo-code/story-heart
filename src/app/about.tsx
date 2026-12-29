import Constants from 'expo-constants';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Platform, Pressable, View } from 'react-native';

import { HEART_APPS_HOME, OTHER_HEART_APPS } from '@/lib/heartAppsList';
import { openStorePage, ratingReported } from '@/lib/askRating';
import { PROBLEM_EMAIL, reportProblem } from '@/lib/problemReport';
import { WHATS_NEW } from '@/lib/whatsNew';
import { Rise } from '@/ui/motion';
import { Group, Icon, Page, Row, SectionHead, T } from '@/ui/parts';
import { C, GUTTER, R } from '@/ui/theme';
import { toast } from '@/ui/toast';

const ICON = require('../../assets/icon.png');

const LOGO = require('../../assets/heart-apps.png');

// About: the app, What's new and Credits (each its own page), the Heart Apps card, and Report a problem.

export default function About() {
  const router = useRouter();
  return (
    <Page barTitle="About">
      <Rise i={0} style={{ alignItems: 'center', paddingHorizontal: GUTTER, marginTop: 8 }}>
        <Image source={ICON} style={{ width: 104, height: 104, borderRadius: 26 }} accessibilityIgnoresInvertColors />
        <T v="display" style={{ marginTop: 16 }}>
          Story Heart
        </T>
        <T v="meta" color={C.ink2} style={{ marginTop: 4 }}>
          {`A Heart App · version ${Constants.expoConfig?.version ?? ''} · made by Inigo`}
        </T>
        <T v="body" color={C.ink2} style={{ textAlign: 'center', marginTop: 12 }}>
          Everything you read and listen to, in one place, with a free library inside it. Free, with an optional Premium.
          No ads, no tracking.
        </T>
      </Rise>

      <Rise i={1} style={{ marginTop: 24 }}>
        <Group>
          <Row icon="auto-awesome" title="What’s new" sub={WHATS_NEW.lines.length === 1 ? 'One change in this update' : `${WHATS_NEW.lines.length} changes in this version`} onPress={() => router.push('/whats-new')} />
          <Row icon="volunteer-activism" title="Credits" sub="Where the books, audiobooks and podcasts come from" onPress={() => router.push('/credits')} divider={false} />
        </Group>
      </Rise>

      <Rise i={2} style={{ marginTop: 28 }}>
        <SectionHead title="Heart Apps" />
        <View style={{ marginHorizontal: GUTTER, marginTop: 12, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: R.card, padding: 16, gap: 10 }}>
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
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: R.md, padding: 10, backgroundColor: pressed ? C.press : C.card })}>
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
            <T v="control" color={C.onInk}>
              All Heart Apps
            </T>
          </Pressable>
        </View>
      </Rise>

      <Rise i={3} style={{ marginTop: 22 }}>
        <Group>
          {Platform.OS === 'android' ? <Row icon="reviews" title="Rate on Google Play" sub="Your rating helps other readers find Story Heart" divider={false} external onPress={() => void openStorePage()} /> : null}
          <Row icon="mail-outline" title={PROBLEM_EMAIL} sub="Write to Inigo" divider={Platform.OS === 'android'} external onPress={() => Linking.openURL(`mailto:${PROBLEM_EMAIL}?subject=Story%20Heart`)} />
          <Row
            icon="flag"
            title="Report a problem"
            sub="Opens an email with the app version, phone model and recent errors. Nothing from your diary."
            onPress={() => {
              ratingReported();
              void reportProblem().then((opened) => opened || toast(`No email app found. Write to ${PROBLEM_EMAIL}`));
            }}
          />
        </Group>
      </Rise>
    </Page>
  );
}
