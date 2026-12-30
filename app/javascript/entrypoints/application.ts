import './application.css';
import '~/lib/i18n';
import * as Turbo from '@hotwired/turbo';
import {
  Archive,
  Ban,
  ChevronRight,
  Copy,
  createIcons,
  Eye,
  EyeOff,
  HardDrive,
  HelpCircle,
  KeyRound,
  LogIn,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  User,
  Users,
} from 'lucide';
import type { ComponentType } from 'react';
import { TurboMount } from 'turbo-mount';
import { registerComponent } from 'turbo-mount/react';
import Backlogs from '~/components/react/Backlogs/index';
import ClosedSprints from '~/components/react/ClosedSprints/index';
import FlashToaster from '~/components/react/FlashToaster';
import Header from '~/components/react/Header';
import Kanban from '~/components/react/Kanban/index';
import ProjectSettings from '~/components/react/ProjectSettings/index';
import ProjectSidebar from '~/components/react/ProjectSidebar';
import ThemePicker from '~/components/react/ThemePicker';
import TicketList from '~/components/react/TicketList/index';
import { applyDemoTheme, getDemoTheme } from '~/lib/theme-utils';

Turbo.start();
Turbo.session.drive = false;
// Drive を切っているので、履歴の復元も Turbo に任せない。残すと、画面側で積んだ履歴
// （?ticket= など）に戻ったときに、Turbo が古い画面の写しに差し替える
// 型定義には stop がない
(Turbo.session.history as unknown as { stop: () => void }).stop();

const drawIcons = () =>
  createIcons({
    icons: {
      Archive,
      Ban,
      ChevronRight,
      Copy,
      Eye,
      EyeOff,
      HardDrive,
      HelpCircle,
      KeyRound,
      LogIn,
      Pencil,
      Plus,
      Search,
      Settings,
      Trash2,
      User,
      Users,
    },
  });

// 横に送るタブ。いまのタブが見える位置まで送り、続きがある側に目印を付ける
const markMoreTabs = (nav: HTMLElement) => {
  const rest = nav.scrollWidth - nav.clientWidth - nav.scrollLeft;
  nav.toggleAttribute('data-more-left', nav.scrollLeft > 1);
  nav.toggleAttribute('data-more-right', rest > 1);
};

const setUpScrollTabs = () => {
  for (const nav of document.querySelectorAll<HTMLElement>(
    '[data-scroll-tabs]',
  )) {
    const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (current) {
      // ページ全体は動かさず、タブの中だけを送って真ん中に置く
      const offset =
        current.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset - (nav.clientWidth - current.offsetWidth) / 2;
    }
    nav.addEventListener('scroll', () => markMoreTabs(nav), { passive: true });
    // 画面の幅が変わったときと、表示されたときに付け直す
    new ResizeObserver(() => markMoreTabs(nav)).observe(nav);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  setUpScrollTabs();
  drawIcons();
  applyDemoTheme(getDemoTheme());
});

// クリップボード API は https か localhost でしか使えないので、だめなときは古い方法で写す
async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = value;
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  }
}

// SAML の IdP のメタデータを読んで、ログイン URL と証明書の欄を埋める
async function loadMetadata(button: HTMLButtonElement) {
  const status = document.querySelector<HTMLElement>('[data-metadata-status]');
  const input = document.getElementById(
    'connection_idp_metadata_url',
  ) as HTMLInputElement | null;
  if (!status || !input) return;

  const result = await postFromSettings(button, status, {
    url: input.value,
  });
  if (!result?.ok) return;

  for (const [key, value] of Object.entries(result.values ?? {})) {
    const field = document.getElementById(`connection_${key}`) as
      | HTMLInputElement
      | HTMLTextAreaElement
      | null;
    if (field) field.value = value ?? '';
  }
  const expires = document.querySelector('[data-cert-expires]');
  if (expires) expires.textContent = result.expires ?? '';
}

// 外部ログインの設定で、保存する前に接続を試す
async function testConnection(button: HTMLButtonElement) {
  const status = document.querySelector<HTMLElement>('[data-test-status]');
  const input = document.getElementById(
    button.dataset.testInput ?? '',
  ) as HTMLInputElement | null;
  // 置き場所の設定は、フォームの中身をまるごと送る
  const form = document.getElementById(
    button.dataset.testForm ?? '',
  ) as HTMLFormElement | null;
  if (!status || (!input && !form)) return;

  if (form) {
    const data = new FormData(form);
    // フォームの PATCH は持ち込まない
    data.delete('_method');
    await postFromSettings(button, status, data);
  } else {
    await postFromSettings(button, status, { issuer: input?.value ?? '' });
  }
}

// 設定の画面から問い合わせて、結果の文を status に出す
async function postFromSettings(
  button: HTMLButtonElement,
  status: HTMLElement,
  body: Record<string, string> | FormData,
) {
  let result:
    | {
        ok: boolean;
        message: string;
        values?: Record<string, string | null>;
        expires?: string;
      }
    | undefined;
  button.disabled = true;
  status.textContent = button.dataset.testing ?? '';
  status.dataset.result = '';
  try {
    const url = button.dataset.testUrl ?? button.dataset.metadataUrl ?? '';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
        'X-CSRF-Token':
          document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content ?? '',
      },
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
    result = await response.json();
    status.textContent = result?.message ?? '';
    status.dataset.result = result?.ok ? 'ok' : 'error';
  } catch {
    status.textContent = button.dataset.failed ?? '';
    status.dataset.result = 'error';
  }
  button.disabled = false;
  return result;
}

// ERB の画面の小さな操作。data-copy は値の写し、data-reveal はパスワードの表示の切り替え
document.addEventListener('click', (event) => {
  const target = event.target as Element;

  const copy = target.closest<HTMLElement>('[data-copy]');
  if (copy) {
    copyText(copy.dataset.copy ?? '').then((copied) => {
      if (!copied) return;

      const status = document.querySelector('[data-copy-status]');
      if (status) status.textContent = copy.dataset.copied ?? '';
      copy.classList.add('text-green-700');
    });
  }

  const test = target.closest<HTMLButtonElement>('[data-test-url]');
  if (test) testConnection(test);

  const load = target.closest<HTMLButtonElement>('[data-metadata-url]');
  if (load) loadMetadata(load);

  const reveal = target.closest<HTMLElement>('[data-reveal]');
  if (reveal) {
    const input = document.getElementById(
      reveal.dataset.reveal ?? '',
    ) as HTMLInputElement | null;
    if (!input) return;

    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(show));
  }
});

// ファイルを選んだら、そのまま送る
document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.matches('input[type="file"][data-auto-submit]')) {
    input.form?.requestSubmit();
  }
});

// 書くアビリティを選ぶと読むアビリティも選び、読むほうを外すと書くほうも外す
document.addEventListener('change', (event) => {
  const box = event.target as HTMLInputElement;
  if (!box.matches('input[type="checkbox"][data-implies]')) return;

  const boxes = [
    ...(box.form?.querySelectorAll<HTMLInputElement>('input[data-implies]') ??
      []),
  ];
  if (box.checked) {
    for (const other of boxes) {
      if (other.value === box.dataset.implies) other.checked = true;
    }
  } else {
    for (const other of boxes) {
      if (other.dataset.implies === box.value) other.checked = false;
    }
  }
});

// 打つそばから一覧を絞る。JS がなくても、Enter で同じ結果になる
let filterTimer: ReturnType<typeof setTimeout> | undefined;
let filterRequest: AbortController | undefined;
const filterList = (form: HTMLFormElement) => {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(async () => {
    const url = new URL(form.action);
    for (const [key, value] of new FormData(form)) {
      if (value) url.searchParams.set(key, String(value));
    }
    filterRequest?.abort();
    filterRequest = new AbortController();
    const response = await fetch(url, { signal: filterRequest.signal }).catch(
      () => null,
    );
    if (!response?.ok) return;
    const id = form.dataset.liveFilter ?? '';
    const next = new DOMParser()
      .parseFromString(await response.text(), 'text/html')
      .getElementById(id);
    const list = document.getElementById(id);
    if (!next || !list) return;
    list.replaceChildren(...next.childNodes);
    window.history.replaceState(window.history.state, '', url);
    drawIcons();
  }, 250);
};

document.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement;
  const form = target.closest<HTMLFormElement>('form[data-live-filter]');
  if (form) filterList(form);

  // チケット番号の例を、打ったプレフィックスに合わせる
  const preview = target.dataset?.prefixPreview;
  if (preview) {
    for (const part of document.querySelectorAll(`#${preview} [data-prefix]`)) {
      part.textContent = target.value || target.placeholder;
    }
  }
});

const turboMount = new TurboMount();

// Props are passed at runtime from ERB via turbo_mount — cast to satisfy turbo-mount's type
// biome-ignore lint/suspicious/noExplicitAny: turbo-mount requires ComponentType<any> for dynamic prop passing
const reg = (name: string, c: ComponentType<any>) =>
  registerComponent(turboMount, name, c);

reg('FlashToaster', FlashToaster);
reg('Header', Header);
reg('ProjectSidebar', ProjectSidebar);
reg('TicketList', TicketList);
reg('ProjectSettings', ProjectSettings);
reg('Backlogs', Backlogs);
reg('ClosedSprints', ClosedSprints);
reg('Kanban', Kanban);
reg('ThemePicker', ThemePicker);

export { turboMount };
