// Generates public/data/drones.json — the single source of truth for the site.
// Run: node scripts/build-data.mjs
//
// Units are metres, Y is up and +Z is the nose. Repeat structures (arms,
// motors, props) are generated from angles so the data stays consistent.

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(fileURLToPath(new URL('../public/data/drones.json', import.meta.url)));
const DEG = Math.PI / 180;
const round3 = (value) => Math.round(value * 1000) / 1000;
const roundVec = (vec) => vec.map(round3);
/** Direction on the ground plane for an angle measured from +Z towards +X. */
const polar = (deg, r) => [Math.sin(deg * DEG) * r, Math.cos(deg * DEG) * r];

function part(id, name, group, shape, pos, opts = {}) {
  return {
    id,
    name,
    group,
    shape,
    pos: roundVec(pos),
    rot: opts.rot || [0, 0, 0],
    color: opts.color || '#4b5563',
    explode: roundVec(opts.explode || [0, 0, 0]),
    stage: opts.stage ?? 1,
    desc: opts.desc || '',
    specs: opts.specs || {},
  };
}

// --- 1. multirotor: quadcopter -------------------------------------------

function quadcopter() {
  const parts = [
    part('body', '机身中框', '机身', { type: 'box', size: [0.16, 0.05, 0.10] }, [0, 0, 0], {
      color: '#2f3640', stage: 0,
      desc: '承载飞控、电池与四条机臂的中心结构',
      specs: { 材质: '碳纤维 + 铝合金' },
    }),
    part('shell-top', '上壳', '机身', { type: 'box', size: [0.15, 0.02, 0.09] }, [0, 0.036, 0], {
      color: '#3d4654', explode: [0, 0.30, 0], stage: 3,
      desc: '保护航电并整理气流', specs: { 材质: '工程塑料' },
    }),
    part('plate-bottom', '下板', '机身', { type: 'box', size: [0.15, 0.012, 0.09] }, [0, -0.032, 0], {
      color: '#1f242b', explode: [0, -0.24, 0], stage: 3,
      desc: '底部结构板，安装电池与起落架',
    }),
  ];

  [45, 135, 225, 315].forEach((deg, index) => {
    const n = index + 1;
    const [dx, dz] = polar(deg, 1);
    const tip = 0.20;
    parts.push(part(`arm-${n}`, `机臂 ${n}`, '机身', { type: 'box', size: [0.022, 0.014, 0.16] },
      [dx * 0.11, 0, dz * 0.11], {
        rot: [0, deg, 0], color: '#4b5563',
        explode: [dx * 0.20, 0, dz * 0.20], stage: 2,
        desc: '连接机身与电机，传递推力',
      }));
    parts.push(part(`motor-${n}`, `电机 ${n}`, '动力', { type: 'cylinder', radius: 0.02, height: 0.03 },
      [dx * tip, 0.022, dz * tip], {
        color: '#c0392b', explode: [dx * 0.28, 0.10, dz * 0.28], stage: 2,
        desc: '无刷外转子电机', specs: { KV: '920' },
      }));
    parts.push(part(`prop-${n}`, `螺旋桨 ${n}`, '动力',
      { type: 'prop', radius: 0.10, blades: 2, thickness: 0.004 },
      [dx * tip, 0.042, dz * tip], {
        rot: [0, deg + 20, 0], color: '#111827',
        explode: [dx * 0.34, 0.24, dz * 0.34], stage: 1,
        desc: '两叶折叠桨', specs: { 直径: '8 英寸' },
      }));
    parts.push(part(`guard-${n}`, `护桨 ${n}`, '机身', { type: 'torus', radius: 0.115, tube: 0.005 },
      [dx * tip, 0.03, dz * tip], {
        color: '#9ca3af', explode: [dx * 0.40, -0.02, dz * 0.40], stage: 1,
        desc: '桨叶保护圈，防止碰撞伤人',
      }));
  });

  parts.push(
    part('battery', '电池', '动力', { type: 'box', size: [0.10, 0.035, 0.06] }, [0, -0.062, 0], {
      color: '#e67e22', explode: [0, -0.20, 0], stage: 2,
      desc: '锂聚合物电池', specs: { 容量: '4500 mAh', 电压: '4S 14.8 V' },
    }),
    part('fc', '飞控', '航电', { type: 'box', size: [0.045, 0.008, 0.045] }, [0, 0.004, 0], {
      color: '#16a34a', explode: [0, 0.14, 0], stage: 3,
      desc: '姿态解算与飞行控制主板', specs: { 处理器: 'STM32F4' },
    }),
    part('esc', '电调', '航电', { type: 'box', size: [0.05, 0.006, 0.05] }, [0, -0.012, 0], {
      color: '#2563eb', explode: [0, 0.10, -0.10], stage: 3,
      desc: '四合一无刷电调', specs: { 持续电流: '40 A' },
    }),
    part('gps', 'GPS 模块', '航电', { type: 'cylinder', radius: 0.02, height: 0.012 }, [0, 0.055, -0.03], {
      color: '#111827', explode: [0, 0.22, -0.12], stage: 3,
      desc: '定位与磁罗盘模块',
    }),
    part('gimbal', '云台相机', '载荷', { type: 'box', size: [0.05, 0.04, 0.04] }, [0, -0.05, 0.075], {
      color: '#1f2937', explode: [0, -0.10, 0.24], stage: 1,
      desc: '三轴机械增稳云台与相机', specs: { 像素: '2000 万' },
    }),
    part('gear-left', '起落架（左）', '起落架', { type: 'box', size: [0.012, 0.07, 0.012] },
      [-0.06, -0.075, 0], {
        color: '#374151', explode: [-0.10, -0.18, 0], stage: 1, desc: '左侧支脚',
      }),
    part('gear-right', '起落架（右）', '起落架', { type: 'box', size: [0.012, 0.07, 0.012] },
      [0.06, -0.075, 0], {
        color: '#374151', explode: [0.10, -0.18, 0], stage: 1, desc: '右侧支脚',
      }),
    part('antenna', '图传天线', '航电', { type: 'cylinder', radius: 0.004, height: 0.05 },
      [0, 0.07, -0.05], {
        color: '#111827', explode: [0, 0.26, -0.16], stage: 3, desc: '图像传输天线',
      }),
  );

  return {
    id: 'quad-photo',
    category: 'multirotor',
    name: '四旋翼航拍机',
    name_en: 'Quadcopter',
    summary: 'X 形四旋翼：四个机臂对称分布，结构简单、悬停稳定，是最典型的消费级航拍平台。',
    specs: { 轴距: '330 mm', 起飞重量: '1.4 kg', 续航: '28 min' },
    parts,
  };
}

// --- 2. fixed-wing: mapping plane ----------------------------------------

function fixedWing() {
  const parts = [
    part('fuselage', '机身', '机身', { type: 'box', size: [0.09, 0.09, 0.70] }, [0, 0, 0], {
      color: '#e5e7eb', stage: 0,
      desc: '机身主结构，内部容纳电池与航电', specs: { 材质: 'EPO 泡沫 + 碳管' },
    }),
    part('nose', '机头罩', '机身', { type: 'cone', radius: 0.045, height: 0.12 }, [0, 0, 0.41], {
      rot: [90, 0, 0], color: '#d1d5db', explode: [0, 0, 0.26], stage: 2,
      desc: '机头整流罩',
    }),
    part('wing-left', '左机翼', '气动面', { type: 'box', size: [0.60, 0.012, 0.16] }, [-0.345, 0.01, 0.02], {
      color: '#f3f4f6', explode: [-0.30, 0.04, 0], stage: 1,
      desc: '产生主要升力', specs: { 翼展: '1.3 m' },
    }),
    part('wing-right', '右机翼', '气动面', { type: 'box', size: [0.60, 0.012, 0.16] }, [0.345, 0.01, 0.02], {
      color: '#f3f4f6', explode: [0.30, 0.04, 0], stage: 1,
      desc: '产生主要升力', specs: { 翼展: '1.3 m' },
    }),
    part('aileron-left', '左副翼', '气动面', { type: 'box', size: [0.20, 0.008, 0.035] },
      [-0.50, 0.01, -0.078], {
        color: '#93c5fd', explode: [-0.42, 0.10, -0.06], stage: 1, desc: '控制滚转',
      }),
    part('aileron-right', '右副翼', '气动面', { type: 'box', size: [0.20, 0.008, 0.035] },
      [0.50, 0.01, -0.078], {
        color: '#93c5fd', explode: [0.42, 0.10, -0.06], stage: 1, desc: '控制滚转',
      }),
    part('h-tail', '水平尾翼', '气动面', { type: 'box', size: [0.30, 0.01, 0.08] }, [0, 0.03, -0.30], {
      color: '#f3f4f6', explode: [0, 0.06, -0.24], stage: 2, desc: '俯仰配平与稳定',
    }),
    part('v-tail', '垂直尾翼', '气动面', { type: 'box', size: [0.012, 0.14, 0.09] }, [0, 0.10, -0.30], {
      color: '#e5e7eb', explode: [0, 0.24, -0.24], stage: 2, desc: '航向稳定',
    }),
    part('motor', '尾推电机', '动力', { type: 'cylinder', radius: 0.02, height: 0.04 }, [0, 0, -0.37], {
      rot: [90, 0, 0], color: '#c0392b', explode: [0, 0.05, -0.26], stage: 2,
      desc: '尾推无刷电机', specs: { KV: '1400' },
    }),
    part('prop', '尾推螺旋桨', '动力', { type: 'prop', radius: 0.09, blades: 2, thickness: 0.004 },
      [0, 0, -0.40], {
        rot: [90, 0, 0], color: '#111827', explode: [0, 0.05, -0.36], stage: 1,
        desc: '尾推折叠桨', specs: { 直径: '7 英寸' },
      }),
    part('battery', '电池组', '动力', { type: 'box', size: [0.06, 0.04, 0.14] }, [0, -0.01, 0.05], {
      color: '#e67e22', explode: [0, 0.20, 0.06], stage: 3,
      desc: '高能量密度锂聚合物电池', specs: { 容量: '8000 mAh' },
    }),
    part('fc', '飞控', '航电', { type: 'box', size: [0.045, 0.008, 0.045] }, [0, 0.01, -0.05], {
      color: '#16a34a', explode: [0, 0.14, -0.06], stage: 3, desc: '固定翼飞控与自驾仪',
    }),
    part('gps', 'GPS 模块', '航电', { type: 'cylinder', radius: 0.02, height: 0.012 }, [0, 0.052, 0.10], {
      color: '#111827', explode: [0, 0.24, 0.14], stage: 3, desc: '定位与磁罗盘',
    }),
    part('camera', '测绘相机', '载荷', { type: 'box', size: [0.07, 0.05, 0.07] }, [0, -0.07, 0.10], {
      color: '#1f2937', explode: [0, -0.20, 0.12], stage: 1,
      desc: '下视测绘相机', specs: { 像素: '4500 万' },
    }),
    part('gear', '前起落架', '起落架', { type: 'box', size: [0.02, 0.10, 0.02] }, [0, -0.095, 0.22], {
      color: '#374151', explode: [0, -0.22, 0.18], stage: 1, desc: '机头支撑',
    }),
    part('antenna', '数据链天线', '航电', { type: 'cylinder', radius: 0.004, height: 0.06 },
      [0, 0.075, -0.10], {
        color: '#111827', explode: [0, 0.26, -0.10], stage: 3, desc: '远距离数据链天线',
      }),
  ];

  return {
    id: 'fw-mapping',
    category: 'fixedwing',
    name: '测绘固定翼',
    name_en: 'Mapping Fixed-Wing',
    summary: '固定翼布局：机翼产生升力，尾推螺旋桨提供推力，航时长、效率高，适合大面积测绘。',
    specs: { 翼展: '1.3 m', 续航: '90 min', 航程: '60 km' },
    parts,
  };
}

// --- 3. VTOL: hybrid wing -------------------------------------------------

function vtol() {
  const parts = [
    part('fuselage', '机身', '机身', { type: 'box', size: [0.10, 0.10, 0.80] }, [0, 0, 0], {
      color: '#e5e7eb', stage: 0, desc: '复合翼机身，内部容纳电池与航电',
    }),
    part('nose', '机头罩', '机身', { type: 'cone', radius: 0.05, height: 0.14 }, [0, 0, 0.47], {
      rot: [90, 0, 0], color: '#d1d5db', explode: [0, 0, 0.28], stage: 2, desc: '机头整流罩',
    }),
    part('wing-left', '左机翼', '气动面', { type: 'box', size: [0.70, 0.014, 0.18] }, [-0.40, 0.01, 0.02], {
      color: '#f3f4f6', explode: [-0.32, 0.05, 0], stage: 1,
      desc: '巡航升力来源', specs: { 翼展: '1.6 m' },
    }),
    part('wing-right', '右机翼', '气动面', { type: 'box', size: [0.70, 0.014, 0.18] }, [0.40, 0.01, 0.02], {
      color: '#f3f4f6', explode: [0.32, 0.05, 0], stage: 1,
      desc: '巡航升力来源', specs: { 翼展: '1.6 m' },
    }),
    part('boom-left', '左支臂', '机身', { type: 'box', size: [0.025, 0.025, 0.66] }, [-0.40, -0.02, 0.02], {
      color: '#4b5563', explode: [-0.20, -0.14, 0], stage: 2,
      desc: '承载前后两个升力旋翼的支臂',
    }),
    part('boom-right', '右支臂', '机身', { type: 'box', size: [0.025, 0.025, 0.66] }, [0.40, -0.02, 0.02], {
      color: '#4b5563', explode: [0.20, -0.14, 0], stage: 2,
      desc: '承载前后两个升力旋翼的支臂',
    }),
  ];

  const liftStations = [
    { id: 'fl', label: '左前', x: -0.40, z: 0.35 },
    { id: 'fr', label: '右前', x: 0.40, z: 0.35 },
    { id: 'rl', label: '左后', x: -0.40, z: -0.31 },
    { id: 'rr', label: '右后', x: 0.40, z: -0.31 },
  ];
  liftStations.forEach((station) => {
    const dirX = Math.sign(station.x);
    parts.push(part(`lift-motor-${station.id}`, `${station.label}升力电机`, '动力',
      { type: 'cylinder', radius: 0.022, height: 0.035 }, [station.x, 0.02, station.z], {
        color: '#c0392b', explode: [dirX * 0.26, 0.12, Math.sign(station.z) * 0.08], stage: 2,
        desc: '垂直起降用无刷电机',
      }));
    parts.push(part(`lift-prop-${station.id}`, `${station.label}升力桨`, '动力',
      { type: 'prop', radius: 0.15, blades: 2, thickness: 0.004 }, [station.x, 0.045, station.z], {
        color: '#111827', explode: [dirX * 0.32, 0.26, Math.sign(station.z) * 0.10], stage: 1,
        desc: '垂直起降螺旋桨', specs: { 直径: '12 英寸' },
      }));
  });

  parts.push(
    part('h-tail', '水平尾翼', '气动面', { type: 'box', size: [0.34, 0.012, 0.09] }, [0, 0.03, -0.36], {
      color: '#f3f4f6', explode: [0, 0.06, -0.26], stage: 2, desc: '俯仰稳定',
    }),
    part('v-tail', '垂直尾翼', '气动面', { type: 'box', size: [0.014, 0.16, 0.10] }, [0, 0.11, -0.36], {
      color: '#e5e7eb', explode: [0, 0.26, -0.26], stage: 2, desc: '航向稳定',
    }),
    part('pusher-motor', '尾推电机', '动力', { type: 'cylinder', radius: 0.024, height: 0.05 },
      [0, 0, -0.425], {
        rot: [90, 0, 0], color: '#c0392b', explode: [0, 0.05, -0.28], stage: 2, desc: '巡航推力电机',
      }),
    part('pusher-prop', '尾推螺旋桨', '动力', { type: 'prop', radius: 0.10, blades: 2, thickness: 0.004 },
      [0, 0, -0.46], {
        rot: [90, 0, 0], color: '#111827', explode: [0, 0.05, -0.38], stage: 1, desc: '巡航螺旋桨',
      }),
    part('battery', '电池组', '动力', { type: 'box', size: [0.07, 0.045, 0.16] }, [0, -0.012, 0.05], {
      color: '#e67e22', explode: [0, 0.22, 0.06], stage: 3, desc: '大容量电池组',
    }),
    part('fc', '飞控', '航电', { type: 'box', size: [0.05, 0.008, 0.05] }, [0, 0.012, -0.06], {
      color: '#16a34a', explode: [0, 0.15, -0.06], stage: 3,
      desc: '同时管理垂直与巡航两种飞行模式',
    }),
    part('gps', 'GPS 模块', '航电', { type: 'cylinder', radius: 0.02, height: 0.012 }, [0, 0.057, 0.12], {
      color: '#111827', explode: [0, 0.25, 0.14], stage: 3, desc: '定位与磁罗盘',
    }),
    part('camera', '测绘相机', '载荷', { type: 'box', size: [0.08, 0.055, 0.08] }, [0, -0.078, 0.12], {
      color: '#1f2937', explode: [0, -0.22, 0.12], stage: 1, desc: '下视测绘相机',
    }),
    part('gear', '起落架', '起落架', { type: 'box', size: [0.02, 0.11, 0.02] }, [0, -0.105, 0.26], {
      color: '#374151', explode: [0, -0.24, 0.18], stage: 1, desc: '机头支撑',
    }),
    part('antenna', '数据链天线', '航电', { type: 'cylinder', radius: 0.004, height: 0.06 },
      [0, 0.08, -0.12], {
        color: '#111827', explode: [0, 0.28, -0.12], stage: 3, desc: '数据链天线',
      }),
  );

  return {
    id: 'vtol-hybrid',
    category: 'vtol',
    name: '垂起固定翼',
    name_en: 'VTOL Hybrid',
    summary: '复合翼：四个升力旋翼负责垂直起降，尾推螺旋桨负责巡航，兼得固定翼航时与多旋翼起降能力。',
    specs: { 翼展: '1.6 m', 续航: '180 min', 垂直起降: '支持' },
    parts,
  };
}

// --- 4. FPV racer ---------------------------------------------------------

function fpv() {
  const parts = [
    part('frame-bottom', '底板', '机身', { type: 'box', size: [0.11, 0.003, 0.11] }, [0, 0, 0], {
      color: '#1f2937', stage: 0, desc: '碳纤维底板，承载全部部件', specs: { 厚度: '3 mm' },
    }),
    part('frame-top', '顶板', '机身', { type: 'box', size: [0.07, 0.003, 0.09] }, [0, 0.03, 0], {
      color: '#374151', explode: [0, 0.22, 0], stage: 3, desc: '保护飞控与图传',
    }),
  ];

  [45, 135, 225, 315].forEach((deg, index) => {
    const n = index + 1;
    const [dx, dz] = polar(deg, 1);
    parts.push(part(`arm-${n}`, `机臂 ${n}`, '机身', { type: 'box', size: [0.02, 0.004, 0.12] },
      [dx * 0.06, 0, dz * 0.06], {
        rot: [0, deg, 0], color: '#4b5563',
        explode: [dx * 0.16, 0, dz * 0.16], stage: 2, desc: '一体式机臂',
      }));
    parts.push(part(`motor-${n}`, `电机 ${n}`, '动力', { type: 'cylinder', radius: 0.014, height: 0.02 },
      [dx * 0.11, 0.012, dz * 0.11], {
        color: '#c0392b', explode: [dx * 0.22, 0.06, dz * 0.22], stage: 2,
        desc: '高转速无刷电机', specs: { KV: '2450' },
      }));
    parts.push(part(`prop-${n}`, `螺旋桨 ${n}`, '动力',
      { type: 'prop', radius: 0.064, blades: 3, thickness: 0.003 },
      [dx * 0.11, 0.026, dz * 0.11], {
        rot: [0, deg + 30, 0], color: '#0ea5e9',
        explode: [dx * 0.28, 0.16, dz * 0.28], stage: 1,
        desc: '三叶竞速桨', specs: { 直径: '5 英寸' },
      }));
  });

  parts.push(
    part('fc', '飞控', '航电', { type: 'box', size: [0.036, 0.006, 0.036] }, [0, 0.012, 0], {
      color: '#16a34a', explode: [0, 0.10, 0], stage: 3, desc: 'F4 飞控',
    }),
    part('esc', '电调', '航电', { type: 'box', size: [0.04, 0.006, 0.04] }, [0, 0.022, 0], {
      color: '#2563eb', explode: [0, 0.16, 0], stage: 3, desc: '四合一无刷电调',
    }),
    part('vtx', '图传', '航电', { type: 'box', size: [0.03, 0.008, 0.03] }, [0, 0.036, -0.025], {
      color: '#7c3aed', explode: [0, 0.20, -0.10], stage: 3, desc: '模拟图传发射器',
    }),
    part('camera', 'FPV 摄像头', '载荷', { type: 'box', size: [0.022, 0.022, 0.02] }, [0, 0.02, 0.05], {
      color: '#1f2937', explode: [0, 0.04, 0.20], stage: 1, desc: '低延迟第一人称摄像头',
    }),
    part('antenna', '棒棒糖天线', '航电', { type: 'cylinder', radius: 0.005, height: 0.07 },
      [0, 0.06, -0.05], {
        color: '#111827', explode: [0, 0.24, -0.16], stage: 3, desc: '图传接收天线',
      }),
    part('battery', '电池', '动力', { type: 'box', size: [0.035, 0.03, 0.075] }, [0, 0.048, 0], {
      color: '#e67e22', explode: [0, 0.30, 0], stage: 2,
      desc: '绑带固定的高倍率电池', specs: { 容量: '1300 mAh', 电压: '6S' },
    }),
  );

  return {
    id: 'fpv-racer',
    category: 'fpv',
    name: '竞速穿越机',
    name_en: 'FPV Racer',
    summary: '穿越机：结构极简、推重比高，部件集中在几块板上，摔坏后可快速更换。',
    specs: { 轴距: '210 mm', 起飞重量: '0.35 kg', 最高速度: '160 km/h' },
    parts,
  };
}

// --- 5. hexacopter: industrial -------------------------------------------

function hexacopter() {
  const parts = [
    part('center-plate', '中心板', '机身', { type: 'box', size: [0.22, 0.008, 0.22] }, [0, 0, 0], {
      color: '#2f3640', stage: 0, desc: '六条机臂的安装基准', specs: { 材质: '碳纤维' },
    }),
    part('plate-top', '上板', '机身', { type: 'box', size: [0.20, 0.006, 0.20] }, [0, 0.035, 0], {
      color: '#3d4654', explode: [0, 0.34, 0], stage: 3, desc: '保护航电',
    }),
    part('plate-bottom', '下板', '机身', { type: 'box', size: [0.20, 0.006, 0.20] }, [0, -0.03, 0], {
      color: '#1f242b', explode: [0, -0.26, 0], stage: 3, desc: '承载电池与载荷',
    }),
  ];

  [30, 90, 150, 210, 270, 330].forEach((deg, index) => {
    const n = index + 1;
    const [dx, dz] = polar(deg, 1);
    parts.push(part(`arm-${n}`, `机臂 ${n}`, '机身', { type: 'box', size: [0.03, 0.02, 0.30] },
      [dx * 0.22, 0, dz * 0.22], {
        rot: [0, deg, 0], color: '#4b5563',
        explode: [dx * 0.24, 0, dz * 0.24], stage: 2, desc: '可折叠机臂',
      }));
    parts.push(part(`motor-${n}`, `电机 ${n}`, '动力', { type: 'cylinder', radius: 0.03, height: 0.045 },
      [dx * 0.40, 0.03, dz * 0.40], {
        color: '#c0392b', explode: [dx * 0.32, 0.10, dz * 0.32], stage: 2,
        desc: '大扭矩无刷电机', specs: { KV: '180' },
      }));
    parts.push(part(`prop-${n}`, `螺旋桨 ${n}`, '动力',
      { type: 'prop', radius: 0.16, blades: 2, thickness: 0.005 },
      [dx * 0.40, 0.06, dz * 0.40], {
        rot: [0, deg + 15, 0], color: '#111827',
        explode: [dx * 0.38, 0.24, dz * 0.38], stage: 1,
        desc: '折叠碳桨', specs: { 直径: '15 英寸' },
      }));
  });

  parts.push(
    part('gear-left', '起落架（左）', '起落架', { type: 'box', size: [0.02, 0.20, 0.02] },
      [-0.12, -0.13, 0], {
        color: '#374151', explode: [-0.12, -0.20, 0], stage: 1, desc: '左侧支撑腿',
      }),
    part('gear-right', '起落架（右）', '起落架', { type: 'box', size: [0.02, 0.20, 0.02] },
      [0.12, -0.13, 0], {
        color: '#374151', explode: [0.12, -0.20, 0], stage: 1, desc: '右侧支撑腿',
      }),
    part('battery-left', '电池（左）', '动力', { type: 'box', size: [0.09, 0.05, 0.14] },
      [-0.06, -0.06, 0], {
        color: '#e67e22', explode: [-0.08, -0.34, 0], stage: 2,
        desc: '双电池冗余供电', specs: { 容量: '12000 mAh' },
      }),
    part('battery-right', '电池（右）', '动力', { type: 'box', size: [0.09, 0.05, 0.14] },
      [0.06, -0.06, 0], {
        color: '#e67e22', explode: [0.08, -0.34, 0], stage: 2,
        desc: '双电池冗余供电', specs: { 容量: '12000 mAh' },
      }),
    part('fc', '飞控', '航电', { type: 'box', size: [0.06, 0.01, 0.06] }, [0, 0.012, 0], {
      color: '#16a34a', explode: [0, 0.16, 0], stage: 3, desc: '多余度飞控',
    }),
    part('gps-left', 'GPS（左）', '航电', { type: 'cylinder', radius: 0.025, height: 0.014 },
      [-0.06, 0.045, -0.05], {
        color: '#111827', explode: [-0.10, 0.26, -0.12], stage: 3, desc: '双 GPS 冗余',
      }),
    part('gps-right', 'GPS（右）', '航电', { type: 'cylinder', radius: 0.025, height: 0.014 },
      [0.06, 0.045, -0.05], {
        color: '#111827', explode: [0.10, 0.26, -0.12], stage: 3, desc: '双 GPS 冗余',
      }),
    part('payload', '云台载荷', '载荷', { type: 'box', size: [0.10, 0.09, 0.10] }, [0, -0.12, 0.08], {
      color: '#7c3aed', explode: [0, -0.14, 0.26], stage: 1,
      desc: '可更换任务载荷（变焦相机 / 激光雷达）', specs: { 载荷: '3 kg' },
    }),
    part('rtk', 'RTK 天线', '航电', { type: 'cylinder', radius: 0.012, height: 0.09 }, [0, 0.09, 0], {
      color: '#111827', explode: [0, 0.40, 0], stage: 3, desc: '厘米级定位天线',
    }),
  );

  return {
    id: 'hexa-industrial',
    category: 'hexacopter',
    name: '工业六旋翼',
    name_en: 'Industrial Hexacopter',
    summary: '六旋翼：六个旋翼提供冗余与更大载荷，常用于巡检、测绘与运输。',
    specs: { 轴距: '800 mm', 起飞重量: '9 kg', 载荷: '3 kg' },
    parts,
  };
}

// --- assemble -------------------------------------------------------------

const categories = [
  { id: 'multirotor', name: '多旋翼', name_en: 'Multirotor',
    blurb: '结构简单、垂直起降、悬停稳定，是最常见的消费级与行业无人机形态。' },
  { id: 'fixedwing', name: '固定翼', name_en: 'Fixed-Wing',
    blurb: '靠机翼产生升力，航时长、航程远、效率高，但需要跑道或弹射起飞。' },
  { id: 'vtol', name: '垂起固定翼', name_en: 'VTOL',
    blurb: '复合翼：升力旋翼负责垂直起降，尾推螺旋桨负责巡航，兼顾两者优点。' },
  { id: 'fpv', name: '穿越机', name_en: 'FPV Racing',
    blurb: '轻量高推重比，第一人称视角竞速，结构极简、可快速维修。' },
  { id: 'hexacopter', name: '六旋翼', name_en: 'Hexacopter',
    blurb: '六个旋翼提供冗余与更大载荷，常用于工业巡检、测绘与运输。' },
];

const drones = [quadcopter(), fixedWing(), vtol(), fpv(), hexacopter()];
const data = { version: 1, categories, drones };

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

console.log(`wrote ${OUT}`);
for (const drone of drones) {
  console.log(`  ${drone.id.padEnd(16)} ${drone.category.padEnd(12)} ${drone.parts.length} parts`);
}
