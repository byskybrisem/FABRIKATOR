// Ayarlar: şirket profili, ses (kanal seviyeleri), titreşim/animasyon/bildirim, 3B grafik kalitesi, bağlantılar.
import { useState, useSyncExternalStore } from "react";
import { Alert, Pressable, StyleSheet, TextInput, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { shell as shellText } from "../src/i18n/shell";
import { usePrefs } from "../src/prefs";
import { useAtolye } from "../src/session";
import { Screen } from "../src/design/Screen";
import { Chip, Emblem, GameButton, Note, Panel, ToggleRow, Txt, VolumeRow } from "../src/design/components";
import { Icon } from "../src/design/icons";
import { color, font, radius, space } from "../src/design/tokens";
import { ROUTES } from "../src/game/advisor";
import { audioDefaults, cleanName, EMBLEM_COLORS, EMBLEMS, NAME_MAX } from "../src/prefsModel";
import { sfx } from "../src/audio/runtime";
import type { SoundId } from "../src/audio/catalog";
import { graphicsStore, MODES, modeLabel, saveMode } from "../src/scene/graphicsSettings";
import { privacyUrl, supportUrl } from "../src/links";
import { ProductionNotifyRow } from "../src/monetization/ProductionNotifier";
import { t } from "../src/i18n";
import { translate } from "../src/i18n/core.ts";
import { LANGUAGES, LANG_CODES } from "../src/i18n/languages.ts";
import type { LanguagePref } from "../src/i18n/core.ts";
import { buildInfoText } from "../src/buildInfo";
import { otaInfoText } from "../src/ota/updates";
import { useAds } from "../src/monetization/contracts";
import { adText } from "../src/monetization/ads/strings";
import { screensB as sb } from "../src/i18n/screensB";
import { liveAnalytics, setLiveConsent } from "../src/monetization/analytics/live-singleton";

/** Seviye değişince yeni ayarla örnek ses (karıştırıcı bir sonraki karede güncellenir). */
const preview = (id: SoundId) => setTimeout(() => sfx(id), 80);

const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert(sb.ayarlar.linkFail.title, sb.ayarlar.linkFail.body(url)));

export default function Settings() {
  const { prefs, update } = usePrefs();
  const { reset } = useAtolye();
  const ads = useAds();
  const analyticsConsent = useSyncExternalStore(liveAnalytics.subscribe, liveAnalytics.getConsent, liveAnalytics.getConsent);
  const analyticsAvailable = useSyncExternalStore(liveAnalytics.subscribe, liveAnalytics.getAvailable, liveAnalytics.getAvailable);
  /** Sıfırlama yalnız açık onayla (geri alınamaz). */
  const confirmReset = () => {
    Alert.alert(
      sb.ayarlar.reset.title,
      sb.ayarlar.reset.body,
      [
        { text: sb.ayarlar.reset.cancel, style: "cancel" },
        { text: sb.ayarlar.reset.confirm, style: "destructive", onPress: () => void reset() },
      ],
    );
    return "dialog" as const;
  };
  const [name, setName] = useState(prefs.companyName);
  const mode = useSyncExternalStore(graphicsStore.subscribe, graphicsStore.get, graphicsStore.get);
  const S = t.settings;
  const A = t.audio;
  return (
    <Screen title={S.title} overline={sb.ayarlar.overline} back={ROUTES.company} testID="screen-settings">
      <Panel overline={S.profile} icon="office">
        <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
          <Emblem name={prefs.emblem} colorIndex={prefs.emblemColor} size={56} />
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={NAME_MAX}
            placeholder={t.menu.namePlaceholder}
            placeholderTextColor={color.faint}
            accessibilityLabel={t.menu.nameLabel}
            style={styles.input}
          />
        </View>
        <View style={styles.row}>
          {EMBLEMS.map((e) => (
            <Pressable
              key={e}
              accessibilityRole="radio"
              accessibilityLabel={t.menu.emblems[e]}
              accessibilityState={{ selected: prefs.emblem === e }}
              onPress={() => update({ emblem: e })}
              style={[styles.pick, prefs.emblem === e && { borderColor: color.accent }]}
            >
              <Icon name={e} size={22} color={EMBLEM_COLORS[prefs.emblemColor]} accent={color.text} />
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          {EMBLEM_COLORS.map((c, i) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityLabel={sb.ayarlar.colorN(i + 1)}
              accessibilityState={{ selected: prefs.emblemColor === i }}
              onPress={() => update({ emblemColor: i })}
              style={[styles.swatch, { backgroundColor: c }, prefs.emblemColor === i && { borderColor: color.text }]}
            />
          ))}
        </View>
        <GameButton
          label={S.save}
          size="md"
          icon="check"
          successLabel={sb.ayarlar.saved}
          disabled={cleanName(name) === prefs.companyName}
          onPress={() => update({ companyName: cleanName(name) || t.menu.defaultName, founded: true, named: true })}
        />
        <Txt variant="small" color={color.muted}>{t.menu.nameHint}</Txt>
      </Panel>

      <Panel overline={translate("lang.title")} icon="info" testID="settings-language">
        <View style={styles.row} accessibilityRole="radiogroup">
          {(["auto", ...LANG_CODES] as LanguagePref[]).map((code) => (
            <Chip
              key={code}
              testID={"settings-language-" + code}
              label={code === "auto" ? translate("lang.auto") : LANGUAGES[code].label}
              active={prefs.language === code}
              onPress={() => update({ language: code })}
            />
          ))}
        </View>
        <Txt variant="small" color={color.muted}>
          {translate("lang.hint")} {prefs.language === "auto" ? translate("lang.autoHint") : ""}
        </Txt>
      </Panel>

      <Panel overline={A.title} icon="sound" testID="settings-audio">
        <ToggleRow icon="soundOff" label={A.muteAll} hint={A.muteAllHint} value={prefs.muted} onChange={(v) => update({ muted: v })} />
        <VolumeRow testID="volume-master" label={A.master} value={prefs.volMaster} disabled={prefs.muted} onChange={(v) => update({ volMaster: v })} onCommit={() => preview("coin_small")} />
        <ToggleRow icon="sound" label={A.music} hint={A.musicHint} value={prefs.music} onChange={(v) => update({ music: v })} />
        <VolumeRow testID="volume-music" label={A.level} value={prefs.volMusic} disabled={prefs.muted || !prefs.music} onChange={(v) => update({ volMusic: v })} />
        <ToggleRow icon="star" label={S.sound} hint={A.sfxHint} value={prefs.sound} onChange={(v) => update({ sound: v })} />
        <VolumeRow testID="volume-sfx" label={A.level} value={prefs.volSfx} disabled={prefs.muted || !prefs.sound} onChange={(v) => update({ volSfx: v })} onCommit={() => preview("coin_small")} />
        <ToggleRow icon="factory" label={A.ambience} hint={A.ambienceHint} value={prefs.ambience} onChange={(v) => update({ ambience: v })} />
        <VolumeRow testID="volume-ambience" label={A.level} value={prefs.volAmbience} disabled={prefs.muted || !prefs.ambience} onChange={(v) => update({ volAmbience: v })} onCommit={() => preview("press_hit")} />
        <ToggleRow icon="bell" label={A.notify} hint={A.notifyHint} value={prefs.notifySounds} onChange={(v) => update({ notifySounds: v })} />
        <ToggleRow icon="vibration" label={S.haptics} value={prefs.haptics} onChange={(v) => update({ haptics: v })} />
        <GameButton testID="settings-audio-reset" label={A.reset} variant="secondary" size="md" icon="settings" successLabel={A.resetDone} onPress={() => update(audioDefaults())} />
        <Txt variant="small" color={color.muted}>{A.silentNote}</Txt>
      </Panel>

      <Panel overline={sb.ayarlar.feedback} icon="bell">
        <ToggleRow icon="motion" label={S.motion} hint={S.motionHint} value={prefs.motion} onChange={(v) => update({ motion: v })} />
        <ToggleRow icon="bell" label={S.notices} hint={S.noticesHint} value={prefs.notices} onChange={(v) => update({ notices: v })} />
        <ProductionNotifyRow />
      </Panel>

      <Panel overline={S.graphics} icon="technology">
        <View style={styles.row} accessibilityRole="radiogroup">
          {MODES.map((m) => (
            <Chip key={m} label={modeLabel[m]} active={mode === m} onPress={() => saveMode(m)} />
          ))}
        </View>
        <Txt variant="small" color={color.muted}>{sb.ayarlar.graphicsHint}</Txt>
      </Panel>

      <Panel overline={sb.ayarlar.guide.overline} title={sb.ayarlar.guide.title} icon="task">
        <Txt variant="small" color={color.textDim}>
          {sb.ayarlar.guide.body}
        </Txt>
        <GameButton
          testID="settings-tutorial-restart"
          label={shellText.tutorial.restart}
          hint={shellText.tutorial.restartHint}
          variant="secondary"
          size="md"
          icon="next"
          onPress={() => {
            update({ tutorial: 0 });
            router.navigate("/" as never);
          }}
        />
      </Panel>

      <Panel overline={sb.ayarlar.privacy.overline} icon="shield">
        <Note>{sb.ayarlar.privacy.note}</Note>
        <GameButton label={sb.ayarlar.privacy.policy} variant="secondary" size="md" icon="shield" onPress={() => router.navigate("/gizlilik" as never)} />
        <GameButton testID="settings-device-stats" label={sb.ayarlar.privacy.counters} variant="secondary" size="md" icon="info" hint={sb.ayarlar.privacy.countersHint} onPress={() => router.navigate("/gelir" as never)} />
        {analyticsAvailable ? <ToggleRow icon="shield" label={sb.ayarlar.privacy.analyticsLabel} hint={sb.ayarlar.privacy.analyticsHint} value={analyticsConsent===true} onChange={setLiveConsent} /> : null}
        {ads.privacyOptionsRequired ? (
          <GameButton testID="settings-ad-privacy" label={adText.privacyOptions} variant="secondary" size="md" icon="shield" hint={adText.privacyOptionsHint} onPress={() => { void ads.openPrivacyOptions(); return "dialog" as const; }} />
        ) : null}
        <GameButton testID="settings-reset" label={sb.ayarlar.newGame} variant="danger" size="md" icon="alert" onPress={confirmReset} />
      </Panel>

      <Panel overline={sb.ayarlar.info} icon="info">
        <GameButton label={S.privacy} variant="secondary" size="md" icon="shield" onPress={() => void open(privacyUrl)} />
        <GameButton label={S.support} variant="secondary" size="md" icon="info" onPress={() => void open(supportUrl)} />
        <Txt variant="micro" color={color.faint} style={{ textAlign: "center" }}>
          {sb.ayarlar.font}
        </Txt>
        <Txt testID="settings-build-info" variant="micro" color={color.faint} selectable style={{ textAlign: "center" }}>
          {buildInfoText()} · {otaInfoText()}
        </Txt>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    fontFamily: font.semibold,
    fontSize: 18,
    color: color.text,
    backgroundColor: color.inset,
    borderWidth: 1,
    borderColor: color.lineHi,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    minHeight: 48,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  pick: {
    width: 46,
    height: 46,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: color.line,
    backgroundColor: color.inset,
    alignItems: "center",
    justifyContent: "center",
  },
  swatch: { width: 32, height: 32, borderRadius: radius.sm, borderWidth: 2, borderColor: "transparent" },
});
