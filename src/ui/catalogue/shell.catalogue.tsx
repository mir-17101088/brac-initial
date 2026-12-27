import { useState, type ReactNode } from 'react';
import { useLang, type Lang } from '../../i18n/index.ts';
import { AppHeader, desktopNavItems, type HeaderVariant } from '../AppHeader/index.ts';
import { BottomSheet } from '../BottomSheet/index.ts';
import { Breadcrumb } from '../Breadcrumb/index.ts';
import { Button } from '../Button/index.ts';
import { ConfirmSheet, SessionExpiredSheet } from '../ConfirmSheet/index.ts';
import { Footer } from '../Footer/index.ts';
import { LanguageToggle } from '../LanguageToggle/index.ts';
import { Logo, LogoLink } from '../Logo/index.ts';
import { MenuSheet, menuItems, type ShellUser, type ThemePref } from '../MenuSheet/index.ts';
import { OfflineBanner } from '../OfflineBanner/index.ts';
import { Switch } from '../Switch/index.ts';
import { TabBar } from '../TabBar/index.ts';
import { showToast, ToastRegion, toastText, undoLabel, type ToastKey } from '../Toast/index.ts';

/*
 * F8c's shell states for /__catalogue and the visual check: every header variant, the
 * desktop header with the UserMenu, the tab bar, toasts, the offline banner, footer,
 * breadcrumb, language toggle, and the sheets. Fixed and sticky parts sit in local frames
 * (a transformed wrapper re-anchors `position: fixed`). Sample copy is from DESIGN-SPEC §4.
 */

const USER: ShellUser = {
  name: 'রহিমা খাতুন',
  initials: 'র',
  pin: '১২৩৪৫',
  role: 'শাখা ব্যবস্থাপক',
};

const MENU_HREFS = {
  home: '#home',
  districts: '#districts',
  map: '#map',
  stories: '#stories',
  awards: '#awards',
  reports: '#reports',
  contribute: '#contribute',
  submissions: '#submissions',
};

const TOASTS: ToastKey[] = [
  'addressCopied',
  'linkCopied',
  'visited',
  'submitted',
  'download',
  'queued',
  'offlineAction',
  'offline',
  'online',
  'locateOff',
  'outsideBd',
  'alreadyReviewed',
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      style={{ padding: '24px 16px', borderTop: '1px solid var(--color-rule-light)' }}
      aria-label={title}
    >
      <h2 lang="en" className="lbl" style={{ marginBottom: 12 }}>
        {title}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'stretch' }}>
        {children}
      </div>
    </section>
  );
}

/** A frame for fixed/sticky parts: full bleed, its own containing block. */
function Frame({ children, height }: { children: ReactNode; height?: number }) {
  return (
    <div
      style={{
        position: 'relative',
        margin: '0 -16px',
        transform: 'translateZ(0)',
        border: '1px dashed var(--color-rule)',
        ...(height ? { height } : {}),
      }}
    >
      {children}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p lang="en" className="meta">
      {children}
    </p>
  );
}

const VARIANTS: HeaderVariant[] = [
  'home',
  'district-top',
  'district-scrolled',
  'tab-root',
  'detail',
];

export function ShellCatalogue() {
  const lang = useLang();
  const [theme, setTheme] = useState<ThemePref>('system');
  const [uiLang, setUiLang] = useState<Lang>('bn');
  const [dataSaver, setDataSaver] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [region, setRegion] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [session, setSession] = useState(false);
  const [offline, setOffline] = useState(true);

  return (
    <div>
      <Section title="Logo">
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
          <Logo width={72} labelled />
          <Logo width={90} labelled />
          <Logo width={96} labelled />
          <LogoLink />
          <span style={{ background: 'var(--color-surface-deep)', padding: 12 }}>
            <Logo width={90} tone="white" labelled />
          </span>
        </div>
      </Section>

      <Section title="AppHeader (mobile variants; desktop shows its own layout at ≥1024 only when given)">
        {VARIANTS.map((v) => (
          <div key={v}>
            <Note>{v}</Note>
            <Frame>
              <AppHeader
                variant={v}
                lang={lang}
                backHref="#back"
                onMenu={() => setMenu(true)}
                onShare={() => showToast(toastText('linkCopied'))}
                searchHref="#search"
                districtName="রাজবাড়ী"
                onDistrict={() => setSheet(true)}
                title="আলোর পথে এক নারী উদ্যোক্তা: রাজবাড়ীর গল্প"
              />
            </Frame>
          </div>
        ))}
        <Note>scrolled (rule) and hidden (translateY -100%) use props; the frame clips.</Note>
        <Frame>
          <AppHeader variant="tab-root" lang={lang} scrolled onMenu={() => setMenu(true)} />
        </Frame>
      </Section>

      <Section title="AppHeader (desktop: resize to 1024+); UserMenu disclosure">
        <Frame height={460}>
          <AppHeader
            variant="home"
            lang={lang}
            onMenu={() => setMenu(true)}
            desktop={{
              nav: desktopNavItems({
                districts: '#districts',
                map: '#map',
                stories: '#stories',
                mine: '#mine',
              }),
              current: 'districts',
              search: (
                <span lang="en" className="meta" style={{ width: 320 }}>
                  (search slot, F8b/F9)
                </span>
              ),
              contributeHref: '#contribute',
              onLangChange: setUiLang,
              user: USER,
              reviewCount: 3,
              onSignOut: () => undefined,
              theme,
              onThemeChange: setTheme,
            }}
          />
        </Frame>
      </Section>

      <Section title="OfflineBanner">
        <Switch label="Offline" checked={offline} onCheckedChange={setOffline} />
        <Frame>
          <OfflineBanner offline={offline} />
        </Frame>
      </Section>

      <Section title="TabBar">
        <Frame height={66}>
          <TabBar
            hrefs={{ home: '#home', search: '#search', map: '#map', mine: '#mine' }}
            current="home"
            lang={lang}
          />
        </Frame>
        <Frame height={66}>
          <TabBar
            hrefs={{ home: '#home', search: '#search', map: '#map', mine: '#mine' }}
            current="mine"
            badges={{ mine: 2 }}
            lang={lang}
          />
        </Frame>
      </Section>

      <Section title="Toast (region is fixed above the tab bar; one at a time)">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TOASTS.map((k) => (
            <Button key={k} variant="secondary" onClick={() => showToast(toastText(k))}>
              {toastText(k)}
            </Button>
          ))}
          <Button
            variant="primary"
            onClick={() =>
              showToast({
                message: toastText('visited'),
                action: { label: undoLabel(), onAction: () => undefined },
              })
            }
          >
            {toastText('visited')} + {undoLabel()}
          </Button>
        </div>
      </Section>

      <Section title="Breadcrumb and LanguageToggle">
        <Breadcrumb
          items={[
            { label: 'হোম', href: '#home' },
            { label: 'ঢাকা বিভাগ', href: '#dhaka' },
            { label: 'রাজবাড়ী' },
          ]}
        />
        <Breadcrumb items={[{ label: 'ঢাকা বিভাগ', href: '#dhaka' }]} />
        <LanguageToggle lang={uiLang} onChange={setUiLang} />
        <div style={{ background: 'var(--color-surface-deep)', padding: '0 12px' }}>
          <LanguageToggle lang={uiLang} onChange={setUiLang} tone="deep" />
        </div>
      </Section>

      <Section title="Sheets">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="secondary" onClick={() => setMenu(true)}>
            MenuSheet
          </Button>
          <Button variant="secondary" onClick={() => setSheet(true)}>
            BottomSheet (modal)
          </Button>
          <Button variant="secondary" onClick={() => setRegion(true)}>
            BottomSheet (region)
          </Button>
          <Button variant="secondary" onClick={() => setConfirm(true)}>
            ConfirmSheet
          </Button>
          <Button variant="secondary" onClick={() => setSession(true)}>
            SessionExpiredSheet
          </Button>
        </div>
      </Section>

      <Footer
        hrefs={{
          districts: '#districts',
          map: '#map',
          stories: '#stories',
          awards: '#awards',
          reports: '#reports',
          contribute: '#contribute',
          mine: '#mine',
          help: '#help',
          privacy: '#privacy',
        }}
        lang={uiLang}
        onLangChange={setUiLang}
        updated="১২ অক্টোবর ২০২৬"
      />

      <MenuSheet
        open={menu}
        onClose={() => setMenu(false)}
        user={USER}
        items={menuItems(MENU_HREFS)}
        current="home"
        reviewCount={3}
        helpHref="#help"
        privacyHref="#privacy"
        lang={uiLang}
        onLangChange={setUiLang}
        theme={theme}
        onThemeChange={setTheme}
        dataSaver={dataSaver}
        onDataSaverChange={setDataSaver}
        onSignOut={() => setMenu(false)}
        updated="১২ অক্টোবর ২০২৬"
      />
      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        modal
        snaps={['half', 'full']}
        title="জেলা বদলান"
      >
        <p>রাজবাড়ী, ফরিদপুর, গোপালগঞ্জ, মাদারীপুর, শরীয়তপুর</p>
      </BottomSheet>
      <BottomSheet
        open={region}
        onClose={() => setRegion(false)}
        snaps={['peek', 'half', 'full']}
        title="রাজবাড়ী সদর শাখা"
      >
        <p>স্টেশন রোড, রাজবাড়ী সদর</p>
      </BottomSheet>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="এই প্রস্তাবটি বাতিল করবেন?"
        body={<p>প্রস্তাবকারী কারণসহ একটি বার্তা পাবেন।</p>}
        confirmLabel="বাতিল করুন"
        onConfirm={() => setConfirm(false)}
      />
      <SessionExpiredSheet open={session} onSignIn={() => setSession(false)} />
      <ToastRegion />
    </div>
  );
}
