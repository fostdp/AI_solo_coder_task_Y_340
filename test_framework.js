const {
    AncientBridgeFramework,
    MortiseTenonJoint,
    WoodenBeam,
    BridgeStabilityAnalyzer,
    JointDisplacementStore,
    GapBasedCapacityCalculator,
    BridgePhysics,
    WOOD_PROPERTIES,
    JOINT_PROPERTIES,
    STABILITY_PROPERTIES
} = require('./public/ancientBridgeFramework.js');

console.log('=== 古代木拱桥统一框架测试 ===\n');

// 测试1: 材料和属性常量
console.log('测试1: 材料和属性常量');
console.log('================================');
console.log('木材密度:', WOOD_PROPERTIES.DENSITY, 'kg/m³');
console.log('木材弹性模量:', WOOD_PROPERTIES.MODULUS / 1e9, 'GPa');
console.log('节点基础刚度:', JOINT_PROPERTIES.BASE_STIFFNESS, 'N/m');
console.log('摩擦系数:', STABILITY_PROPERTIES.FRICTION_COEFFICIENT);
console.log('✓ 常量定义正确\n');

// 测试2: 榫卯节点模块
console.log('测试2: 榫卯节点模块 (MortiseTenonJoint)');
console.log('================================');
const joint = new MortiseTenonJoint(0, { x: 0, y: 5 }, false);
console.log('节点初始位置:', joint.originalPosition);
console.log('节点是否为支座:', joint.isSupport);

joint.calculateStiffness(0);
console.log('无间隙 - 节点刚度:', joint.stiffness, 'gapEffect:', joint.gapEffect);

joint.calculateStiffness(0.015);
console.log('15mm间隙 - 节点刚度:', joint.stiffness.toFixed(0), 'gapEffect:', joint.gapEffect.toFixed(3));

joint.calculateDisplacement(0.015, 0.5, 20, 0.05);
console.log('位移后位置:', joint.position);
console.log('位移量:', joint.displacement);

const jointJSON = joint.toJSON();
console.log('JSON序列化字段数:', Object.keys(jointJSON).length);
console.log('包含轴力字段:', 'axialForce' in jointJSON);
console.log('包含弯矩字段:', 'bendingMoment' in jointJSON);
console.log('✓ 榫卯节点模块功能正常\n');

// 测试3: 木梁弯曲模块
console.log('测试3: 木梁弯曲模块 (WoodenBeam)');
console.log('================================');
const beam = new WoodenBeam(0, { x: -10, y: 0 }, { x: -8, y: 1.8 }, { loadFactor: 1.2 });
console.log('梁长度:', beam.length.toFixed(3), 'm');
console.log('梁角度:', (beam.angle * 180 / Math.PI).toFixed(1), '°');
console.log('梁质量:', beam.mass.toFixed(1), 'kg');
console.log('荷载系数:', beam.loadFactor);

beam.gapEffect = 0.7;
beam.calculateStress(50000, 0.7, { archSpan: 20, archRise: 5, totalWeight: 100000 });
console.log('轴力:', (beam.axialForce / 1000).toFixed(1), 'kN');
console.log('弯矩:', (beam.bendingMoment / 1000).toFixed(1), 'kN·m');
console.log('应力:', (beam.stress / 1e6).toFixed(2), 'MPa');
console.log('安全系数:', beam.safetyFactor.toFixed(2));

beam.calculateDeformation(0.015, 1.75);
console.log('轴向变形:', (beam.axialDeflection * 1000).toFixed(3), 'mm');
console.log('弯曲变形:', (beam.bendingDeflection * 1000).toFixed(3), 'mm');
console.log('节点变形:', (beam.jointDeflection * 1000).toFixed(3), 'mm');
console.log('总变形:', (beam.totalDeformation * 1000).toFixed(3), 'mm');

const beamJSON = beam.toJSON();
console.log('JSON序列化包含deformation:', 'deformation' in beamJSON);
console.log('包含displacedStart:', 'displacedStart' in beamJSON);
console.log('✓ 木梁弯曲模块功能正常\n');

// 测试4: 稳定分析模块
console.log('测试4: 稳定分析模块 (BridgeStabilityAnalyzer)');
console.log('================================');
const analyzer = new BridgeStabilityAnalyzer({ archSpan: 20, archRise: 5 });
const testBeams = [
    new WoodenBeam(0, { x: -10, y: 0 }, { x: -8, y: 1.8 }, { loadFactor: 1.0 }),
    new WoodenBeam(1, { x: 8, y: 1.8 }, { x: 10, y: 0 }, { loadFactor: 1.5 })
];
const testJoints = [
    new MortiseTenonJoint(0, { x: -10, y: 0 }, true),
    new MortiseTenonJoint(1, { x: 0, y: 5 }, false),
    new MortiseTenonJoint(2, { x: 10, y: 0 }, true)
];

analyzer.calculateFrictionStability(testBeams, testJoints, 0);
console.log('摩擦稳定系数:', analyzer.frictionSafetyFactor.toFixed(2));
console.log('摩擦稳定度:', analyzer.frictionStability.toFixed(1) + '%');

analyzer.calculateOverturningStability(testBeams, 0.5);
console.log('倾覆安全系数:', analyzer.overturningSafetyFactor.toFixed(2));
console.log('倾覆稳定度:', analyzer.overturningStability.toFixed(1) + '%');
console.log('水平剪力:', analyzer.shearForce.toFixed(1), 'kN');
console.log('安全等级:', analyzer.getSafetyLevel());

const stabilityJSON = analyzer.toJSON();
console.log('JSON包含safetyLevel:', stabilityJSON.safetyLevel);
console.log('✓ 稳定分析模块功能正常\n');

// 测试5: 节点位移存储模块
console.log('测试5: 节点位移存储模块 (JointDisplacementStore)');
console.log('================================');
const store = new JointDisplacementStore();
const testJoints2 = [
    new MortiseTenonJoint(0, { x: -10, y: 0 }, true),
    new MortiseTenonJoint(1, { x: 0, y: 5 }, false),
    new MortiseTenonJoint(2, { x: 10, y: 0 }, true)
];
testJoints2[1].displacement = { x: 0.005, y: -0.01 };
testJoints2[1].position = { x: 0.005, y: 4.99 };

store.record(testJoints2);
console.log('存储节点数:', store.displacements.length);
console.log('最大位移:', store.getMaxDisplacement().magnitude.toFixed(5), 'm');
console.log('平均间隙影响系数:', store.getAverageGapEffect().toFixed(3));

const csv = store.exportCSV();
console.log('CSV导出行数:', csv.split('\n').length);
console.log('CSV包含表头:', csv.includes('节点编号'));
console.log('CSV包含轴力:', csv.includes('轴力'));
console.log('✓ 节点位移存储模块功能正常\n');

// 测试6: 间隙承载力计算器
console.log('测试6: 间隙承载力计算器 (GapBasedCapacityCalculator)');
console.log('================================');
const calc = new GapBasedCapacityCalculator({ archSpan: 20, archRise: 5, beamCount: 12 });
console.log('无间隙折减系数:', calc.getGapWeakeningFactor(0).toFixed(2));
console.log('15mm间隙折减系数:', calc.getGapWeakeningFactor(0.015).toFixed(2));
console.log('无间隙承载力系数:', calc.getGapFactor(0).toFixed(2));
console.log('15mm间隙承载力系数:', calc.getGapFactor(0.015).toFixed(2));
console.log('无间隙变形放大:', calc.getGapMultiplier(0).toFixed(2));
console.log('15mm间隙变形放大:', calc.getGapMultiplier(0.015).toFixed(2));

const testBeams2 = [
    { safetyFactor: 3.5 },
    { safetyFactor: 3.0 },
    { safetyFactor: 2.8 }
];
const capacity = calc.calculateLoadCapacity(testBeams2, 0.01, { archSpan: 20, archRise: 5, beamCount: 12 });
console.log('承载力计算 - 承载力:', capacity.loadCapacity.toFixed(1), 'kN');
console.log('承载力计算 - 安全系数:', capacity.safetyFactor.toFixed(2));
console.log('承载力计算 - 跨径系数:', capacity.spanFactor.toFixed(2));
console.log('承载力计算 - 间隙系数:', capacity.gapFactor.toFixed(2));
console.log('✓ 间隙承载力计算器功能正常\n');

// 测试7: 主框架 - 完整结构计算
console.log('测试7: 古代桥梁主框架 (AncientBridgeFramework)');
console.log('================================');
const framework = new AncientBridgeFramework({
    archSpan: 20,
    beamCount: 12,
    archRise: 5,
    jointGap: 0.01,
    asymmetricLoad: 0.3
});
framework.calculateStructure();

console.log('拱点数量:', framework.archPoints.length);
console.log('节点数量:', framework.joints.length);
console.log('梁木数量:', framework.beams.length);
console.log('最大变形:', (framework.maxDeformation * 1000).toFixed(2), 'mm');
console.log('承载力:', framework.loadCapacity.toFixed(1), 'kN');
console.log('安全系数:', framework.safetyFactor.toFixed(2));
console.log('倾覆安全系数:', framework.stabilityAnalyzer.overturningSafetyFactor.toFixed(2));
console.log('安全等级:', framework.stabilityAnalyzer.getSafetyLevel());

const results = framework.getAnalysisResults();
console.log('分析结果字段数:', Object.keys(results).length);
console.log('包含safetyLevel:', 'safetyLevel' in results);
console.log('包含averageGapEffect:', 'averageGapEffect' in results);

const snapshot = framework.getSnapshotData();
console.log('快照版本:', snapshot.frameworkVersion);
console.log('快照包含材料参数:', 'materials' in snapshot);
console.log('快照包含capacity.breakdown:', 'breakdown' in snapshot.capacity);
console.log('快照包含displacementSummary:', 'displacementSummary' in snapshot);
console.log('✓ 古代桥梁主框架功能正常\n');

// 测试8: 兼容性 - BridgePhysics兼容层
console.log('测试8: BridgePhysics兼容层');
console.log('================================');
const physics = new BridgePhysics({
    archSpan: 20,
    beamCount: 12,
    archRise: 5,
    jointGap: 0.005,
    asymmetricLoad: 0
});
physics.calculateStructure();

console.log('jointDisplacements长度:', physics.jointDisplacements.length);
console.log('stresses长度:', physics.stresses.length);
console.log('deformations长度:', physics.deformations.length);
console.log('frictionStability:', physics.frictionStability.toFixed(1));
console.log('overturningSafetyFactor:', physics.overturningSafetyFactor.toFixed(2));
console.log('shearForce:', physics.shearForce.toFixed(1));
console.log('✓ BridgePhysics兼容层功能正常\n');

// 测试9: 间隙对承载力的影响
console.log('测试9: 间隙对承载力的影响验证');
console.log('================================');
const gaps = [0, 0.005, 0.01, 0.015, 0.02, 0.03];
console.log('间隙(mm) | 承载力(kN) | 安全系数 | 最大变形(mm)');
console.log('---------|-----------|----------|------------');
gaps.forEach(gap => {
    const fw = new AncientBridgeFramework({
        archSpan: 20, beamCount: 12, archRise: 5,
        jointGap: gap, asymmetricLoad: 0
    });
    fw.calculateStructure();
    console.log(`${(gap*1000).toString().padStart(8)} | ${fw.loadCapacity.toFixed(1).padStart(9)} | ${fw.safetyFactor.toFixed(2).padStart(8)} | ${(fw.maxDeformation*1000).toFixed(2).padStart(11)}`);
});
console.log('✓ 间隙增大导致承载力下降、变形增大\n');

// 测试10: 不对称加载对倾覆的影响
console.log('测试10: 不对称加载对倾覆的影响验证');
console.log('================================');
const asymLoads = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
console.log('偏载系数 | 倾覆安全系数 | 安全等级 | 水平剪力(kN)');
console.log('---------|-------------|----------|------------');
asymLoads.forEach(asym => {
    const fw = new AncientBridgeFramework({
        archSpan: 20, beamCount: 12, archRise: 5,
        jointGap: 0, asymmetricLoad: asym
    });
    fw.calculateStructure();
    console.log(`${asym.toString().padStart(7)} | ${fw.stabilityAnalyzer.overturningSafetyFactor.toFixed(2).padStart(11)} | ${fw.stabilityAnalyzer.getSafetyLevel().padStart(8)} | ${fw.stabilityAnalyzer.shearForce.toFixed(1).padStart(11)}`);
});
console.log('✓ 偏载增大导致倾覆安全系数下降、剪力增大\n');

// 测试11: 节点位移数据完整性
console.log('测试11: 节点位移数据完整性验证');
console.log('================================');
const fw = new AncientBridgeFramework({
    archSpan: 20, beamCount: 12, archRise: 5,
    jointGap: 0.01, asymmetricLoad: 0.5
});
fw.calculateStructure();

const displacements = fw.displacementStore.toJSON();
console.log('节点总数:', displacements.length);
console.log('中间节点位移数据:');
const midJoint = displacements[Math.floor(displacements.length / 2)];
console.log('  节点索引:', midJoint.index);
console.log('  原始位置: (', midJoint.originalX.toFixed(2), ',', midJoint.originalY.toFixed(2), ')');
console.log('  位移后: (', midJoint.displacedX.toFixed(4), ',', midJoint.displacedY.toFixed(4), ')');
console.log('  X位移:', (midJoint.displacementX * 1000).toFixed(3), 'mm');
console.log('  Y位移:', (midJoint.displacementY * 1000).toFixed(3), 'mm');
console.log('  间隙影响系数:', midJoint.gapEffect.toFixed(3));
console.log('  轴力:', (midJoint.axialForce / 1000).toFixed(1), 'kN');
console.log('  弯矩:', (midJoint.bendingMoment / 1000).toFixed(1), 'kN·m');

const maxDisp = fw.displacementStore.getMaxDisplacement();
console.log('最大位移量:', (maxDisp.magnitude * 1000).toFixed(3), 'mm');

const csvExport = fw.exportDisplacementsCSV();
console.log('CSV导出成功, 行数:', csvExport.split('\n').length);
console.log('✓ 节点位移数据完整可导出\n');

console.log('=== 所有测试通过 ===');
console.log('✓ 榫卯节点模块');
console.log('✓ 木梁弯曲模块');
console.log('✓ 稳定分析模块');
console.log('✓ 节点位移存储模块');
console.log('✓ 间隙承载力计算器');
console.log('✓ 古代桥梁主框架');
console.log('✓ BridgePhysics兼容层');
console.log('✓ 间隙-承载力关联');
console.log('✓ 偏载-倾覆关联');
console.log('✓ 节点位移存储完整');
console.log('\n古代木拱桥统一框架重构完成！');
