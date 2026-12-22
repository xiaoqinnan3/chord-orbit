// Virtual stage dimensions (aspect-safe across all screens)
export const WORLD_W = 1000;
export const WORLD_H = 620;

export const COLORS = {
  cyan: { hex: '#4df4ff', rgb: '77, 244, 255', label: '青光' },
  gold: { hex: '#ffcb52', rgb: '255, 203, 82', label: '金光' },
  magenta: { hex: '#ff5cb8', rgb: '255, 92, 184', label: '霓光' },
  any: { hex: '#e2ecff', rgb: '226, 236, 255', label: '任意光' },
};

// 12 handcrafted progressive constellation levels
export const LEVELS = [
  {
    id: 1,
    name: '初鸣',
    subtitle: '划出你的第一根光弦，把流光折射进目标星环',
    hint: '按住拖动，沿着虚线拉出一根斜向光弦，反弹青色流光！',
    maxStrings: 3,
    parStrings: 1,
    guideLine: { x1: 410, y1: 379, x2: 600, y2: 367 },
    emitters: [
      { x: 140, y: 210, angle: 0.42, speed: 300, interval: 1.05, color: 'cyan' },
    ],
    targets: [
      { x: 820, y: 185, radius: 34, required: 6, color: 'cyan' },
    ],
  },
  {
    id: 2,
    name: '折光之廊',
    subtitle: '暗晶屏障阻断了直线，利用高空或底廊绕行',
    hint: '可以用两根光弦完成一次漂亮的折线绕射',
    maxStrings: 3,
    parStrings: 2,
    emitters: [
      { x: 130, y: 310, angle: -0.05, speed: 300, interval: 1.0, color: 'cyan' },
    ],
    targets: [
      { x: 865, y: 310, radius: 33, required: 7, color: 'cyan' },
    ],
    walls: [
      { x1: 500, y1: 185, x2: 500, y2: 455, type: 'absorb' },
    ],
  },
  {
    id: 3,
    name: '双星合鸣',
    subtitle: '点亮第一颗星环后，它会释放通道或让你重织琴弦',
    hint: '点亮其中一个星环后，再调整光弦将流光引入另一颗星环',
    maxStrings: 3,
    parStrings: 2,
    emitters: [
      { x: 145, y: 310, angle: 0.0, speed: 305, interval: 0.92, color: 'cyan' },
    ],
    targets: [
      { x: 760, y: 145, radius: 31, required: 5, color: 'cyan' },
      { x: 760, y: 475, radius: 31, required: 5, color: 'cyan' },
    ],
    walls: [
      { x1: 590, y1: 255, x2: 590, y2: 365, type: 'absorb' },
    ],
  },
  {
    id: 4,
    name: '引力弯弓',
    subtitle: '黑洞引力源会弯曲光子的轨道，小心中心的视界',
    hint: '把流光弹向黑洞上方或下方，借引力甩进屏障背后的星环！',
    maxStrings: 3,
    parStrings: 1,
    emitters: [
      { x: 130, y: 470, angle: -0.22, speed: 300, interval: 1.0, color: 'cyan' },
    ],
    targets: [
      { x: 845, y: 430, radius: 34, required: 7, color: 'cyan' },
    ],
    wells: [
      { x: 525, y: 260, strength: 13500000, range: 270, killRadius: 24 },
    ],
    walls: [
      { x1: 525, y1: 350, x2: 525, y2: 575, type: 'absorb' },
    ],
  },
  {
    id: 5,
    name: '三棱虹桥',
    subtitle: '目标星环只响应金色频谱，先穿过金色棱镜染色！',
    hint: '把青色流光折射穿过上方的金色棱镜，变色后再弹进金色星环',
    maxStrings: 3,
    parStrings: 2,
    emitters: [
      { x: 135, y: 460, angle: -0.3, speed: 300, interval: 1.0, color: 'cyan' },
    ],
    targets: [
      { x: 845, y: 455, radius: 34, required: 7, color: 'gold' },
    ],
    prisms: [
      { x: 500, y: 175, radius: 30, targetColor: 'gold' },
    ],
    walls: [
      { x1: 420, y1: 355, x2: 580, y2: 355, type: 'absorb' },
    ],
  },
  {
    id: 6,
    name: '脉冲之门',
    subtitle: '移动的暗晶闸门封锁了中线，寻找角度或节奏突破',
    hint: '可以利用短弦加速，或把光子高抛绕过移动闸门',
    maxStrings: 3,
    parStrings: 2,
    emitters: [
      { x: 130, y: 310, angle: 0.14, speed: 310, interval: 0.9, color: 'cyan' },
    ],
    targets: [
      { x: 860, y: 240, radius: 33, required: 8, color: 'cyan' },
    ],
    walls: [
      { x1: 480, y1: 140, x2: 480, y2: 320, type: 'absorb', move: { dx: 0, dy: 130, speed: 1.45, phase: 0 } },
      { x1: 640, y1: 300, x2: 640, y2: 490, type: 'absorb', move: { dx: 0, dy: -120, speed: 1.45, phase: 1.6 } },
    ],
  },
  {
    id: 7,
    name: '双色交响',
    subtitle: '青与霓两道流光交错奔涌，分别引入对应的星环',
    hint: '上下两条光束交叉归位，合理安排 4 根光弦互不干扰',
    maxStrings: 4,
    parStrings: 2,
    emitters: [
      { x: 130, y: 165, angle: 0.12, speed: 295, interval: 1.15, color: 'cyan' },
      { x: 130, y: 455, angle: -0.12, speed: 295, interval: 1.15, color: 'magenta', delay: 0.55 },
    ],
    targets: [
      { x: 855, y: 455, radius: 33, required: 6, color: 'cyan' },
      { x: 855, y: 165, radius: 33, required: 6, color: 'magenta' },
    ],
    walls: [
      { x1: 495, y1: 270, x2: 495, y2: 350, type: 'absorb' },
    ],
  },
  {
    id: 8,
    name: '虫洞折跃',
    subtitle: '星环藏在封闭圣殿中，唯有借星际虫洞直抵核心',
    hint: '将流光引入左侧绿色虫洞，它将直接从封闭圣殿内射出！',
    maxStrings: 3,
    parStrings: 2,
    emitters: [
      { x: 130, y: 160, angle: 0.35, speed: 305, interval: 0.95, color: 'cyan' },
    ],
    targets: [
      { x: 820, y: 310, radius: 33, required: 8, color: 'cyan' },
    ],
    portals: [
      { x: 340, y: 485, radius: 28, pairId: 'A', exitAngle: 0, color: '#34d399' },
      { x: 670, y: 310, radius: 28, pairId: 'A', exitAngle: 0, color: '#34d399' },
    ],
    walls: [
      { x1: 600, y1: 190, x2: 915, y2: 190, type: 'absorb' },
      { x1: 600, y1: 430, x2: 915, y2: 430, type: 'absorb' },
      { x1: 600, y1: 190, x2: 600, y2: 430, type: 'absorb' },
      { x1: 915, y1: 190, x2: 915, y2: 430, type: 'absorb' },
    ],
  },
  {
    id: 9,
    name: '引力弹弓',
    subtitle: '双引力源构成 S 形弯道，借助星体甩尾穿过金色棱镜',
    hint: '让流光借左侧引力弯过中墙，穿过棱镜后再落入右侧星环',
    maxStrings: 4,
    parStrings: 2,
    emitters: [
      { x: 120, y: 155, angle: 0.15, speed: 315, interval: 0.98, color: 'cyan' },
    ],
    targets: [
      { x: 865, y: 470, radius: 34, required: 8, color: 'gold' },
    ],
    wells: [
      { x: 360, y: 315, strength: 11500000, range: 230, killRadius: 22 },
      { x: 675, y: 295, strength: 11500000, range: 230, killRadius: 22 },
    ],
    prisms: [
      { x: 520, y: 165, radius: 29, targetColor: 'gold' },
    ],
    walls: [
      { x1: 520, y1: 270, x2: 520, y2: 560, type: 'absorb' },
    ],
  },
  {
    id: 10,
    name: '晶壁迷宫',
    subtitle: '银白色晶壁自带弹性反射，只需一两根弦即可引爆连锁弹射',
    hint: '善用天然的银晶反射壁，画出起手弦触发多段折射！',
    maxStrings: 3,
    parStrings: 1,
    emitters: [
      { x: 120, y: 495, angle: -0.58, speed: 335, interval: 0.9, color: 'magenta' },
    ],
    targets: [
      { x: 855, y: 485, radius: 34, required: 8, color: 'magenta' },
    ],
    walls: [
      { x1: 265, y1: 105, x2: 520, y2: 145, type: 'mirror' },
      { x1: 690, y1: 135, x2: 880, y2: 260, type: 'mirror' },
      { x1: 475, y1: 300, x2: 475, y2: 565, type: 'absorb' },
      { x1: 615, y1: 255, x2: 615, y2: 430, type: 'absorb' },
    ],
  },
  {
    id: 11,
    name: '虹光分流',
    subtitle: '同一道星光需要先后染成金色与霓色，点亮双子星环',
    hint: '先引导流光穿过上方的金色棱镜，满格后再改弦引向下方的霓色棱镜',
    maxStrings: 4,
    parStrings: 3,
    emitters: [
      { x: 115, y: 310, angle: 0.0, speed: 310, interval: 0.85, color: 'cyan' },
    ],
    prisms: [
      { x: 430, y: 150, radius: 29, targetColor: 'gold' },
      { x: 430, y: 470, radius: 29, targetColor: 'magenta' },
    ],
    targets: [
      { x: 845, y: 165, radius: 32, required: 6, color: 'gold' },
      { x: 845, y: 455, radius: 32, required: 6, color: 'magenta' },
    ],
    walls: [
      { x1: 625, y1: 210, x2: 625, y2: 410, type: 'absorb', move: { dx: 0, dy: 70, speed: 1.5, phase: 0 } },
    ],
  },
  {
    id: 12,
    name: '星海终章',
    subtitle: '引力、棱镜、虫洞与银晶齐聚——奏响最终的深空交响',
    hint: '青光直入或借虫洞点亮青环，再用棱镜染金并借引力送入圣殿金环！',
    maxStrings: 4,
    parStrings: 3,
    emitters: [
      { x: 115, y: 170, angle: 0.25, speed: 315, interval: 0.86, color: 'cyan' },
    ],
    prisms: [
      { x: 375, y: 475, radius: 30, targetColor: 'gold' },
    ],
    wells: [
      { x: 500, y: 285, strength: 10500000, range: 210, killRadius: 21 },
    ],
    portals: [
      { x: 645, y: 490, radius: 27, pairId: 'F', exitAngle: -0.25, color: '#34d399' },
      { x: 755, y: 165, radius: 27, pairId: 'F', exitAngle: 0.55, color: '#34d399' },
    ],
    targets: [
      { x: 345, y: 145, radius: 31, required: 6, color: 'cyan' },
      { x: 865, y: 395, radius: 33, required: 7, color: 'gold' },
    ],
    walls: [
      { x1: 650, y1: 265, x2: 790, y2: 265, type: 'mirror' },
      { x1: 710, y1: 310, x2: 710, y2: 545, type: 'absorb' },
    ],
  },
];
