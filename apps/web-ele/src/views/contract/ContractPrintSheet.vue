<script lang="ts" setup>
import { computed } from 'vue';

import { $t } from '#/locales';

const props = defineProps<{
  data: {
    blank?: boolean;
    contractName?: string;
    contentSnapshot?: string;
    contractStatus?: number;
    partyAName?: string;
    partyBName?: string;
    partyASealImage?: string;
    partyBSignImage?: string;
    partyASignTime?: string;
    partyBSignTime?: string;
  };
}>();

const ARTICLE_RE = /^第[一二三四五六七八九十百零0-9]+条/;
const PLACEHOLDER_RE = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}|[＿_]{2,}/g;
const FOOTER_RE =
  /^(甲方（盖章）|乙方（(?:盖章\s*[／/]\s*签字|签字\s*[／/]\s*盖章|签字)）|签署日期)[：:]/;

function stripSignFooter(body: string) {
  const lines = body.replace(/\s+$/, '').split('\n');
  while (lines.length) {
    const last = lines[lines.length - 1].trim();
    if (!last || FOOTER_RE.test(last)) {
      lines.pop();
      continue;
    }
    break;
  }
  return lines.join('\n').replace(/\s+$/, '');
}

const parsed = computed(() => {
  const lines = String(props.data.contentSnapshot || '')
    .replace(/\r\n/g, '\n')
    .split('\n');
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i += 1;
  if (i < lines.length) {
    const head = lines[i].trim();
    if (head && !head.includes('：') && !head.includes(':') && !ARTICLE_RE.test(head)) {
      i += 1;
    }
  }

  const preamble: Array<{ label: string; value: string }> = [];
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i += 1;
      continue;
    }
    if (ARTICLE_RE.test(trimmed)) break;
    const match = trimmed.match(/^(.+?)[：:]\s*(.*)$/);
    if (!match) break;
    preamble.push({ label: match[1].trim(), value: match[2] ?? '' });
    i += 1;
  }

  return {
    preamble,
    body: stripSignFooter(lines.slice(i).join('\n').replace(/^\n+/, '')),
  };
});

type PrintPart = { kind: 'text' | 'blank'; text: string; wide?: boolean; narrow?: boolean };

function blankShape(token: string) {
  if (/[＿_]{2,}/.test(token)) {
    return { wide: token.length >= 8, narrow: token.length > 0 && token.length < 5 };
  }
  const key = token.replace(/[{}]/g, '').trim();
  if (key === 'serviceScope') return { wide: true, narrow: false };
  if (key === 'totalAmount') return { wide: false, narrow: true };
  return { wide: false, narrow: false };
}

function tokenizeLine(line: string): PrintPart[] {
  const parts: PrintPart[] = [];
  const re = new RegExp(PLACEHOLDER_RE.source, 'g');
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(line))) {
    if (match.index > last) {
      parts.push({ kind: 'text', text: line.slice(last, match.index) });
    }
    const shape = blankShape(match[0]);
    parts.push({ kind: 'blank', text: '', wide: shape.wide, narrow: shape.narrow });
    last = match.index + match[0].length;
  }
  if (last < line.length) {
    parts.push({ kind: 'text', text: line.slice(last) });
  }
  if (!parts.length) {
    parts.push({ kind: 'text', text: '' });
  }
  return parts;
}

const bodyLines = computed(() =>
  parsed.value.body.split('\n').map((line) => ({
    article: ARTICLE_RE.test(line.trim()),
    empty: !line.trim(),
    parts: tokenizeLine(line),
  })),
);

const watermark = computed(() => {
  const status = Number(props.data.contractStatus);
  if (status === 0) return $t('global.contract.statusDraft');
  if (status === 3) return $t('global.contract.statusVoid');
  return '';
});
</script>

<template>
  <div class="print-sheet" :class="{ 'print-sheet--blank': data.blank }">
    <div v-if="watermark && !data.blank" class="watermark">{{ watermark }}</div>
    <h1 class="print-title">{{ data.contractName || $t('global.contract.contractName') }}</h1>
    <div v-if="parsed.preamble.length" class="print-parties">
      <div
        v-for="(item, index) in parsed.preamble"
        :key="`${item.label}-${index}`"
        class="print-party-item"
        :class="{ 'print-party-item--blank': data.blank }"
      >
        <span class="print-party-label">{{ item.label }}：</span>
        <template v-if="data.blank">
          <template v-for="(part, partIndex) in tokenizeLine(item.value || '')" :key="partIndex">
            <span v-if="part.kind === 'text' && part.text">{{ part.text }}</span>
            <span
              v-else-if="part.kind === 'blank'"
              class="write-blank write-blank--field"
              :class="{ 'write-blank--long': part.wide, 'write-blank--short': part.narrow }"
            ></span>
          </template>
          <span v-if="!item.value" class="write-blank write-blank--field"></span>
        </template>
        <span v-else>{{ item.value }}</span>
      </div>
    </div>
    <div v-if="data.blank" class="print-body">
      <div
        v-for="(line, index) in bodyLines"
        :key="index"
        class="print-line"
        :class="{ 'print-line--article': line.article, 'print-line--gap': line.empty }"
      >
        <template v-for="(part, partIndex) in line.parts" :key="partIndex">
          <span v-if="part.kind === 'text'">{{ part.text }}</span>
          <span
            v-else
            class="write-blank"
            :class="{ 'write-blank--long': part.wide, 'write-blank--short': part.narrow }"
          ></span>
        </template>
      </div>
    </div>
    <div v-else class="print-body">{{ parsed.body }}</div>
    <div v-if="data.blank" class="print-sign print-sign--blank">
      <div class="print-sign-col">
        <div class="print-sign-label">甲方（盖章）</div>
        <div class="print-sign-box"></div>
        <div class="print-sign-date">签署日期：<span class="write-blank"></span></div>
      </div>
      <div class="print-sign-col">
        <div class="print-sign-label">乙方（签字／盖章）</div>
        <div class="print-sign-box"></div>
        <div class="print-sign-date">签署日期：<span class="write-blank"></span></div>
      </div>
    </div>
    <div v-else class="print-sign">
      <div class="print-sign-col print-sign-a">
        <div class="print-sign-label">{{ $t('global.contract.partyASeal') }}</div>
        <div class="print-sign-name">{{ data.partyAName || '________________' }}</div>
        <img
          v-if="data.partyASealImage"
          class="print-seal-img"
          :src="data.partyASealImage"
          alt=""
        />
        <div v-if="data.partyASignTime" class="print-sign-time">
          {{ $t('global.contract.signTime') }}：{{ data.partyASignTime }}
        </div>
      </div>
      <div class="print-sign-col">
        <div class="print-sign-label">{{ $t('global.contract.partyBSign') }}</div>
        <img
          v-if="data.partyBSignImage"
          class="print-sign-img"
          :src="data.partyBSignImage"
          alt=""
        />
        <div v-if="data.partyBSignTime" class="print-sign-time">
          {{ $t('global.contract.signTime') }}：{{ data.partyBSignTime }}
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.print-sheet {
  position: relative;
  box-sizing: border-box;
  padding: 8mm 6mm 10mm;
  color: #111;
  background: #fff;
  overflow: visible;
  font-family: 'Songti SC', 'SimSun', 'STSong', 'Noto Serif SC', serif;
}

.watermark {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 96px;
  font-weight: 700;
  color: rgba(0, 0, 0, 0.08);
  letter-spacing: 12px;
  transform: rotate(-24deg);
  pointer-events: none;
  z-index: 0;
}

.print-title,
.print-parties,
.print-body,
.print-sign {
  position: relative;
  z-index: 1;
}

.print-title {
  margin: 0 0 18px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 1px;
  text-align: center;
  line-height: 1.4;
}

.print-parties {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 32px;
  margin-bottom: 20px;
  font-size: 14px;
  line-height: 1.7;
}

.print-party-item {
  min-width: 0;
  word-break: break-word;
}

.print-party-label {
  color: #333;
}

.print-body {
  min-height: 240px;
  margin-bottom: 28px;
  font-size: 14px;
  line-height: 1.9;
  white-space: pre-wrap;
  word-break: break-word;
}

.print-sheet--blank .print-parties {
  grid-template-columns: 1fr;
  gap: 10px 0;
}

.print-party-item--blank {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}

.print-party-item--blank .print-party-label {
  flex-shrink: 0;
}

.print-sheet--blank .print-body {
  white-space: normal;
}

.print-line {
  min-height: 1.9em;
  page-break-inside: avoid;
  break-inside: avoid;
}

.print-line--article {
  margin-top: 10px;
  font-weight: 700;
  page-break-after: avoid;
  break-after: avoid;
}

.print-line--gap {
  min-height: 0.8em;
}

.write-blank {
  display: inline-block;
  min-width: 7.5em;
  height: 1.15em;
  margin: 0 2px;
  border-bottom: 1px solid #111;
  vertical-align: text-bottom;
}

.write-blank--field {
  flex: 1;
  min-width: 140px;
}

.write-blank--long {
  min-width: 14em;
}

.write-blank--short {
  min-width: 4.5em;
}

.print-sign--blank {
  margin-top: 12px;
}

.print-sign-box {
  width: 132px;
  height: 96px;
  margin-top: 8px;
  border: 1px solid #222;
}

.print-sign-date {
  margin-top: 10px;
  font-size: 14px;
}

.print-sign {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  overflow: visible;
  page-break-inside: avoid;
  break-inside: avoid;
}

.print-sign-col {
  position: relative;
  min-height: 120px;
}

.print-sign-a {
  padding-bottom: 12px;
}

.print-seal-img {
  position: absolute;
  left: 28px;
  top: 0;
  width: 132px;
  height: 132px;
  object-fit: contain;
  pointer-events: none;
  transform: rotate(-12deg);
  mix-blend-mode: multiply;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

.print-sign-label {
  margin-bottom: 8px;
  font-size: 13px;
  color: #666;
}

.print-sign-name {
  font-size: 15px;
  font-weight: 600;
}

.print-sign-img {
  display: block;
  width: 200px;
  height: 88px;
  margin-top: 8px;
  object-fit: contain;
  background: #fff;
}

.print-sign-time {
  margin-top: 8px;
  font-size: 12px;
  color: #666;
}
</style>
