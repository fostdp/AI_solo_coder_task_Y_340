const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const { AncientBridgeFramework } = require('./public/ancientBridgeFramework.js');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = './bridge_data.json';

const ANCIENT_BRIDGE_TEMPLATES = [
  {
    name: '赵州桥',
    location: '河北赵县',
    dynasty: '隋代',
    builtYear: 605,
    archSpan: 37.02,
    archRise: 7.23,
    beamCount: 28,
    description: '世界上现存最早的敞肩石拱桥',
    materialType: 'stone',
    culturalValue: '世界文化遗产'
  },
  {
    name: '卢沟桥',
    location: '北京丰台',
    dynasty: '金代',
    builtYear: 1192,
    archSpan: 16,
    archRise: 3.5,
    beamCount: 11,
    description: '华北最长的古代石桥',
    materialType: 'stone',
    culturalValue: '全国重点文物保护单位'
  },
  {
    name: '虹桥',
    location: '河南开封',
    dynasty: '北宋',
    builtYear: 1050,
    archSpan: 20,
    archRise: 5,
    beamCount: 12,
    description: '《清明上河图》中标志性木拱桥',
    materialType: 'wood',
    culturalValue: '历史文化名桥'
  },
  {
    name: '程阳风雨桥',
    location: '广西三江',
    dynasty: '近代',
    builtYear: 1916,
    archSpan: 16,
    archRise: 4,
    beamCount: 10,
    description: '侗族木构建筑的杰出代表',
    materialType: 'wood',
    culturalValue: '全国重点文物保护单位'
  },
  {
    name: '万安桥',
    location: '福建泉州',
    dynasty: '北宋',
    builtYear: 1059,
    archSpan: 15,
    archRise: 3.5,
    beamCount: 9,
    description: '中国现存最早的跨海梁式石桥',
    materialType: 'stone',
    culturalValue: '全国重点文物保护单位'
  }
];

const DB_SCHEMA = {
  bridges: {
    fields: ['id', 'name', 'location', 'dynasty', 'built_year', 'arch_span', 'arch_rise', 
             'beam_count', 'joint_gap', 'asymmetric_load', 'description', 'material_type', 
             'cultural_value', 'status', 'created_at', 'updated_at']
  },
  snapshots: {
    fields: ['id', 'bridge_id', 'load_capacity', 'max_deformation', 'stress_distribution',
             'snapshot_data', 'analysis_type', 'created_at']
  },
  analysis_records: {
    fields: ['id', 'bridge_id', 'analysis_type', 'parameters', 'results', 'created_at']
  }
};

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    return { bridges: [], snapshots: [] };
  }
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return { bridges: [], snapshots: [] };
  }
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function initData() {
  const data = readData();
  if (!data.bridges) data.bridges = [];
  if (!data.snapshots) data.snapshots = [];
  if (!data.analysis_records) data.analysis_records = [];
  if (!data.initialized) {
    ANCIENT_BRIDGE_TEMPLATES.forEach((template, index) => {
      if (!data.bridges.find(b => b.name === template.name)) {
        const newBridge = {
          id: data.bridges.length > 0 ? Math.max(...data.bridges.map(b => b.id)) + 1 : index + 1,
          name: template.name,
          location: template.location,
          dynasty: template.dynasty,
          built_year: template.builtYear,
          arch_span: template.archSpan,
          arch_rise: template.archRise,
          beam_count: template.beamCount,
          joint_gap: 0,
          asymmetric_load: 0,
          description: template.description,
          material_type: template.materialType,
          cultural_value: template.culturalValue,
          status: 'template',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        data.bridges.push(newBridge);
      }
    });
    data.initialized = true;
    writeData(data);
  }
  return data;
}

function calculateCapacityCurve(params) {
  const { archSpan, beamCount, archRise, minGap, maxGap, gapSteps } = params;
  const results = [];
  
  for (let i = 0; i <= gapSteps; i++) {
    const gap = minGap + (maxGap - minGap) * (i / gapSteps);
    const framework = new AncientBridgeFramework({
      archSpan, beamCount, archRise,
      jointGap: gap,
      asymmetricLoad: 0
    });
    framework.calculateStructure();
    const analysis = framework.getAnalysisResults();
    
    results.push({
      gap: gap,
      gapMm: (gap * 1000).toFixed(1),
      loadCapacity: parseFloat(analysis.loadCapacity),
      safetyFactor: parseFloat(analysis.safetyFactor),
      maxDeformation: parseFloat(analysis.maxDeformation),
      overturningSafetyFactor: parseFloat(analysis.overturningSafetyFactor),
      averageGapEffect: parseFloat(analysis.averageGapEffect)
    });
  }
  
  return results;
}

function calculateStabilityCurve(params) {
  const { archSpan, beamCount, archRise, jointGap, minAsym, maxAsym, asymSteps } = params;
  const results = [];
  
  for (let i = 0; i <= asymSteps; i++) {
    const asymLoad = minAsym + (maxAsym - minAsym) * (i / asymSteps);
    const framework = new AncientBridgeFramework({
      archSpan, beamCount, archRise,
      jointGap,
      asymmetricLoad: asymLoad
    });
    framework.calculateStructure();
    const analysis = framework.getAnalysisResults();
    
    results.push({
      asymmetricLoad: asymLoad,
      loadCapacity: parseFloat(analysis.loadCapacity),
      safetyFactor: parseFloat(analysis.safetyFactor),
      overturningSafetyFactor: parseFloat(analysis.overturningSafetyFactor),
      shearForce: parseFloat(analysis.shearForce),
      safetyLevel: analysis.safetyLevel
    });
  }
  
  return results;
}

function calculateOptimalDesign(params) {
  const { archSpan, beamCount, archRise, maxGap } = params;
  const results = [];
  
  for (let bc = Math.max(6, beamCount - 3); bc <= beamCount + 3; bc++) {
    for (let ar = Math.max(2, archRise - 1); ar <= archRise + 1; ar += 0.5) {
      const framework = new AncientBridgeFramework({
        archSpan, beamCount: bc, archRise: ar,
        jointGap: maxGap,
        asymmetricLoad: 0
      });
      framework.calculateStructure();
      const analysis = framework.getAnalysisResults();
      
      const score = parseFloat(analysis.loadCapacity) / (bc * ar) * 100;
      
      results.push({
        beamCount: bc,
        archRise: ar,
        loadCapacity: parseFloat(analysis.loadCapacity),
        safetyFactor: parseFloat(analysis.safetyFactor),
        maxDeformation: parseFloat(analysis.maxDeformation),
        score: score.toFixed(2)
      });
    }
  }
  
  results.sort((a, b) => parseFloat(b.score) - parseFloat(a.score));
  return results.slice(0, 5);
}

app.post('/api/bridge', (req, res) => {
  try {
    const { archSpan, beamCount, archRise, jointGap, asymmetricLoad } = req.body;
    const data = initData();
    
    const newBridge = {
      id: data.bridges.length > 0 ? Math.max(...data.bridges.map(b => b.id)) + 1 : 1,
      arch_span: archSpan,
      beam_count: beamCount,
      arch_rise: archRise,
      joint_gap: jointGap || 0,
      asymmetric_load: asymmetricLoad || 0,
      created_at: new Date().toISOString()
    };
    
    data.bridges.push(newBridge);
    writeData(data);
    
    res.json({ 
      id: newBridge.id, 
      archSpan: newBridge.arch_span, 
      beamCount: newBridge.beam_count, 
      archRise: newBridge.arch_rise,
      jointGap: newBridge.joint_gap,
      asymmetricLoad: newBridge.asymmetric_load,
      params: {
        archSpan: newBridge.arch_span,
        beamCount: newBridge.beam_count,
        archRise: newBridge.arch_rise,
        jointGap: newBridge.joint_gap,
        asymmetricLoad: newBridge.asymmetric_load
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bridges', (req, res) => {
  try {
    const data = initData();
    const bridges = data.bridges
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(b => ({
        ...b,
        joint_gap: b.joint_gap || 0,
        asymmetric_load: b.asymmetric_load || 0,
        params: {
          archSpan: b.arch_span,
          beamCount: b.beam_count,
          archRise: b.arch_rise,
          jointGap: b.joint_gap || 0,
          asymmetricLoad: b.asymmetric_load || 0
        }
      }));
    res.json(bridges);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bridge/:id', (req, res) => {
  try {
    const data = initData();
    const bridge = data.bridges.find(b => b.id === parseInt(req.params.id));
    if (bridge) {
      bridge.joint_gap = bridge.joint_gap || 0;
      bridge.asymmetric_load = bridge.asymmetric_load || 0;
      bridge.params = {
        archSpan: bridge.arch_span,
        beamCount: bridge.beam_count,
        archRise: bridge.arch_rise,
        jointGap: bridge.joint_gap,
        asymmetricLoad: bridge.asymmetric_load
      };
    }
    res.json(bridge);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/snapshot', (req, res) => {
  try {
    const { bridgeId, loadCapacity, maxDeformation, stressDistribution, snapshotData } = req.body;
    const data = initData();
    
    const newSnapshot = {
      id: data.snapshots.length > 0 ? Math.max(...data.snapshots.map(s => s.id)) + 1 : 1,
      bridge_id: bridgeId,
      load_capacity: loadCapacity,
      max_deformation: maxDeformation,
      stress_distribution: JSON.stringify(stressDistribution),
      snapshot_data: JSON.stringify(snapshotData),
      created_at: new Date().toISOString()
    };
    
    data.snapshots.push(newSnapshot);
    writeData(data);
    
    res.json({ id: newSnapshot.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/snapshots/:bridgeId', (req, res) => {
  try {
    const data = initData();
    const snapshots = data.snapshots
      .filter(s => s.bridge_id === parseInt(req.params.bridgeId))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(row => ({
        ...row,
        stressDistribution: JSON.parse(row.stress_distribution),
        snapshotData: JSON.parse(row.snapshot_data)
      }));
    res.json(snapshots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/snapshot/:snapshotId/displacements', (req, res) => {
  try {
    const data = initData();
    const snapshot = data.snapshots.find(s => s.id === parseInt(req.params.snapshotId));
    
    if (!snapshot) {
      res.status(404).json({ error: '快照不存在' });
      return;
    }
    
    const snapshotData = JSON.parse(snapshot.snapshot_data);
    const displacements = {
      snapshotId: snapshot.id,
      bridgeId: snapshot.bridge_id,
      createdAt: snapshot.created_at,
      joints: snapshotData.joints || [],
      beams: snapshotData.beams ? snapshotData.beams.map(b => ({
        index: b.index,
        deformation: b.deformation,
        axialDeflection: b.axialDeflection,
        bendingDeflection: b.bendingDeflection,
        displacedStart: b.displacedStart,
        displacedEnd: b.displacedEnd
      })) : [],
      stability: snapshotData.stability || {},
      analysis: snapshotData.analysis || {}
    };
    
    res.json(displacements);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/snapshot/:snapshotId/export_csv', (req, res) => {
  try {
    const data = initData();
    const snapshot = data.snapshots.find(s => s.id === parseInt(req.params.snapshotId));
    
    if (!snapshot) {
      res.status(404).json({ error: '快照不存在' });
      return;
    }
    
    const snapshotData = JSON.parse(snapshot.snapshot_data);
    
    let csv = '节点编号,原始X(m),原始Y(m),位移后X(m),位移后Y(m),X位移(m),Y位移(m),间隙影响系数\n';
    (snapshotData.joints || []).forEach(j => {
      csv += `${j.index},${j.originalX},${j.originalY},${j.displacedX},${j.displacedY},${j.displacementX},${j.displacementY},${j.gapEffect}\n`;
    });
    
    csv += '\n梁编号,变形(m),轴向变形(m),弯曲变形(m)\n';
    (snapshotData.beams || []).forEach(b => {
      csv += `${b.index},${b.deformation},${b.axialDeflection},${b.bendingDeflection}\n`;
    });
    
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="displacement_snapshot_${snapshot.id}.csv"`);
    res.send('\ufeff' + csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bridges/templates', (req, res) => {
  try {
    res.json({
      templates: ANCIENT_BRIDGE_TEMPLATES,
      schema: DB_SCHEMA
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/bridges/templates/:name', (req, res) => {
  try {
    const template = ANCIENT_BRIDGE_TEMPLATES.find(t => 
      t.name.toLowerCase().includes(req.params.name.toLowerCase())
    );
    
    if (!template) {
      res.status(404).json({ error: '未找到该古桥模板' });
      return;
    }
    
    const framework = new AncientBridgeFramework({
      archSpan: template.archSpan,
      beamCount: template.beamCount,
      archRise: template.archRise,
      jointGap: 0,
      asymmetricLoad: 0
    });
    framework.calculateStructure();
    
    res.json({
      template,
      analysis: framework.getAnalysisResults(),
      snapshotData: framework.getSnapshotData()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/analysis/capacity_curve', (req, res) => {
  try {
    const { archSpan, beamCount, archRise, minGap = 0, maxGap = 0.03, gapSteps = 30 } = req.body;
    
    const data = initData();
    const recordId = data.analysis_records.length > 0 
      ? Math.max(...data.analysis_records.map(r => r.id)) + 1 : 1;
    
    const curveData = calculateCapacityCurve({
      archSpan, beamCount, archRise, minGap, maxGap, gapSteps
    });
    
    const analysisRecord = {
      id: recordId,
      bridge_id: req.body.bridgeId || null,
      analysis_type: 'capacity_curve',
      parameters: { archSpan, beamCount, archRise, minGap, maxGap, gapSteps },
      results: curveData,
      created_at: new Date().toISOString()
    };
    
    data.analysis_records.push(analysisRecord);
    writeData(data);
    
    res.json({
      recordId,
      curve: curveData,
      summary: {
        capacityAtZero: curveData[0].loadCapacity,
        capacityAtMax: curveData[curveData.length - 1].loadCapacity,
        capacityDrop: ((curveData[0].loadCapacity - curveData[curveData.length - 1].loadCapacity) / curveData[0].loadCapacity * 100).toFixed(1) + '%',
        criticalGapMm: (curveData.find(d => d.safetyFactor < 2.0)?.gap * 1000 || 30).toFixed(1)
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/analysis/stability_curve', (req, res) => {
  try {
    const { archSpan, beamCount, archRise, jointGap = 0, minAsym = 0, maxAsym = 1.0, asymSteps = 20 } = req.body;
    
    const data = initData();
    const recordId = data.analysis_records.length > 0 
      ? Math.max(...data.analysis_records.map(r => r.id)) + 1 : 1;
    
    const curveData = calculateStabilityCurve({
      archSpan, beamCount, archRise, jointGap, minAsym, maxAsym, asymSteps
    });
    
    const analysisRecord = {
      id: recordId,
      bridge_id: req.body.bridgeId || null,
      analysis_type: 'stability_curve',
      parameters: { archSpan, beamCount, archRise, jointGap, minAsym, maxAsym, asymSteps },
      results: curveData,
      created_at: new Date().toISOString()
    };
    
    data.analysis_records.push(analysisRecord);
    writeData(data);
    
    res.json({
      recordId,
      curve: curveData,
      summary: {
        safetyAtZero: curveData[0].overturningSafetyFactor,
        safetyAtMax: curveData[curveData.length - 1].overturningSafetyFactor,
        criticalLoad: curveData.find(d => d.overturningSafetyFactor < 1.5)?.asymmetricLoad || 1.0,
        maxShearForce: Math.max(...curveData.map(d => Math.abs(d.shearForce))).toFixed(1)
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/analysis/optimal_design', (req, res) => {
  try {
    const { archSpan, beamCount, archRise, maxGap = 0.01 } = req.body;
    
    const optimalDesigns = calculateOptimalDesign({
      archSpan, beamCount, archRise, maxGap
    });
    
    res.json({
      designs: optimalDesigns,
      recommendation: optimalDesigns[0],
      parameters: { archSpan, beamCount, archRise, maxGap }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analysis/records', (req, res) => {
  try {
    const data = initData();
    const records = data.analysis_records
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 50);
    
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/database/schema', (req, res) => {
  try {
    const data = initData();
    res.json({
      schema: DB_SCHEMA,
      statistics: {
        bridgesCount: data.bridges.length,
        snapshotsCount: data.snapshots.length,
        analysisRecordsCount: data.analysis_records.length,
        initialized: data.initialized
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/analysis/compare', (req, res) => {
  try {
    const { bridgeIds } = req.query;
    if (!bridgeIds) {
      res.status(400).json({ error: '请提供bridgeIds参数' });
      return;
    }
    
    const ids = bridgeIds.split(',').map(id => parseInt(id));
    const data = initData();
    
    const comparisons = ids.map(id => {
      const bridge = data.bridges.find(b => b.id === id);
      if (!bridge) return null;
      
      const framework = new AncientBridgeFramework({
        archSpan: bridge.arch_span,
        beamCount: bridge.beam_count,
        archRise: bridge.arch_rise,
        jointGap: bridge.joint_gap || 0,
        asymmetricLoad: bridge.asymmetric_load || 0
      });
      framework.calculateStructure();
      
      return {
        bridgeId: id,
        name: bridge.name,
        params: {
          archSpan: bridge.arch_span,
          beamCount: bridge.beam_count,
          archRise: bridge.arch_rise
        },
        analysis: framework.getAnalysisResults()
      };
    }).filter(Boolean);
    
    res.json({ comparisons });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
  console.log(`API文档:`);
  console.log(`  GET  /api/bridges/templates - 获取古桥模板`);
  console.log(`  POST /api/analysis/capacity_curve - 承载力曲线分析`);
  console.log(`  POST /api/analysis/stability_curve - 稳定曲线分析`);
  console.log(`  POST /api/analysis/optimal_design - 优化设计建议`);
  console.log(`  GET  /api/database/schema - 数据库Schema信息`);
});
