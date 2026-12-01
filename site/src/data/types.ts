export type BenchmarkCategory =
  | '3d-webgl'
  | 'svg-animation'
  | 'generative-art'
  | 'fullstack-engineering';

export type BenchmarkViewerKind =
  | 'voxel-3d'
  | 'svg-compare'
  | 'live-sandbox'
  | 'engineering';

export interface ModelProfile {
  id: string;
  name: string;
  provider: string;
  family: string;
  tier: string;
  accentDot: string;
  summary: string;
  strengths: string[];
  repoFolder: string;
  unlabeled?: boolean;
}

export interface MetricEntry {
  label: string;
  value: string;
  note?: string;
}

export interface StillFrame {
  timeSec: number;
  label: string;
  src: string;
}

export interface SvgVariant {
  id: string;
  label: string;
  kind: 'static-svg' | 'animated-svg' | 'video' | 'raster';
  src: string;
  sourceCodePath?: string;
  sizeLabel: string;
  note?: string;
}

export interface CodeFilePreview {
  label: string;
  repoPath: string;
  artifactPath: string;
  language: string;
  description: string;
}

export interface Submission {
  modelId: string;
  label: string;
  subtitle: string;
  repoPath: string;
  buildTime?: string;
  deliverableSize?: string;
  architecture?: string;
  videoSrc?: string;
  liveHtmlSrc?: string;
  stills?: StillFrame[];
  svgVariants?: SvgVariant[];
  notesArtifactPath?: string;
  screenshots?: {
    id: string;
    label: string;
    caption: string;
    src: string;
  }[];
  codeFiles?: CodeFilePreview[];
  highlights: string[];
  metrics: Record<string, string>;
}

export interface BenchmarkMetricColumn {
  key: string;
  label: string;
  mono?: boolean;
}

export interface FollowUpPrompt {
  id: string;
  label: string;
  modelId: string;
  text: string;
  outcome: string;
}

export interface Benchmark {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  category: BenchmarkCategory;
  categoryLabel: string;
  viewerKind: BenchmarkViewerKind;
  featured?: boolean;
  dateLabel: string;
  harness: string;
  summary: string;
  evaluationFocus: string[];
  promptStatus: 'verified' | 'pending';
  promptText: string;
  promptNote: string;
  followUpPrompts?: FollowUpPrompt[];
  metricColumns: BenchmarkMetricColumn[];
  submissions: Submission[];
  takeaways: string[];
}
