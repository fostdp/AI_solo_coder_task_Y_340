// ==========================================================================
// 古代木拱桥框架 - Ancient Bridge Framework
// 统一管理：榫卯节点、梁木弯曲、稳定验算、间隙相关承载力、节点位移存储
// ==========================================================================

const WOOD_PROPERTIES = {
    DENSITY: 500,
    MODULUS: 10e9,
    STRENGTH: 40e6,
    BEAM_WIDTH: 0.3,
    BEAM_HEIGHT: 0.4,
    CROSS_SECTION_AREA: 0.3 * 0.4,
    SECTION_MODULUS: (0.3 * 0.4 * 0.4) / 6,
    MOMENT_OF_INERTIA: (0.3 * Math.pow(0.4, 3)) / 12
};

const JOINT_PROPERTIES = {
    BASE_STIFFNESS: 1e8,
    GAP_THRESHOLD: 0.01,
    MIN_GAP_EFFECT: 0.1,
    SUPPORT_STIFFNESS_MULTIPLIER: 10
};

const STABILITY_PROPERTIES = {
    FRICTION_COEFFICIENT: 0.6,
    GRAVITY: 9.81,
    MIN_OVERTURNING_SAFETY: 1.5,
    MIN_FRICTION_SAFETY: 1.2
};

// ==========================================================================
// 榫卯节点类 - MortiseTenonJoint
// 处理节点刚度、间隙影响、位移计算
// ==========================================================================
class MortiseTenonJoint {
    constructor(index, position, isSupport = false) {
        this.index = index;
        this.isSupport = isSupport;
        this.originalPosition = { ...position };
        this.position = { ...position };
        this.displacement = { x: 0, y: 0 };
        
        this.stiffness = 0;
        this.gapEffect = 1.0;
        this.force = { x: 0, y: 0 };
        this.reaction = { x: 0, y: 0 };
        
        this.axialForce = 0;
        this.bendingMoment = 0;
        this.shearForce = 0;
    }

    calculateStiffness(jointGap) {
        if (this.isSupport) {
            this.stiffness = JOINT_PROPERTIES.BASE_STIFFNESS * JOINT_PROPERTIES.SUPPORT_STIFFNESS_MULTIPLIER;
            this.gapEffect = 1.0;
        } else {
            const gapEffect = Math.max(
                JOINT_PROPERTIES.MIN_GAP_EFFECT,
                1 - (jointGap / JOINT_PROPERTIES.GAP_THRESHOLD) * 0.9
            );
            this.stiffness = JOINT_PROPERTIES.BASE_STIFFNESS * gapEffect;
            this.gapEffect = gapEffect;
        }
    }

    calculateDisplacement(jointGap, asymmetricLoad, archSpan, maxDeformation) {
        if (this.isSupport) {
            this.displacement = { x: 0, y: 0 };
            return;
        }

        const normalizedX = this.originalPosition.x / (archSpan / 2);
        const loadEffect = asymmetricLoad * normalizedX * 0.05;
        
        const yDisp = -maxDeformation * (1 - Math.abs(normalizedX)) * this.gapEffect;
        const xDisp = loadEffect * this.gapEffect + (Math.random() - 0.5) * jointGap * 0.1;
        
        this.displacement = { x: xDisp, y: yDisp };
        this.position = {
            x: this.originalPosition.x + xDisp,
            y: this.originalPosition.y + yDisp
        };
    }

    toJSON() {
        return {
            index: this.index,
            originalX: this.originalPosition.x,
            originalY: this.originalPosition.y,
            displacedX: this.position.x,
            displacedY: this.position.y,
            displacementX: this.displacement.x,
            displacementY: this.displacement.y,
            gapEffect: this.gapEffect,
            stiffness: this.stiffness,
            axialForce: this.axialForce,
            bendingMoment: this.bendingMoment,
            shearForce: this.shearForce,
            isSupport: this.isSupport
        };
    }
}

// ==========================================================================
// 木梁类 - WoodenBeam
// 处理梁的弯曲、应力、变形计算
// ==========================================================================
class WoodenBeam {
    constructor(index, start, end, params = {}) {
        this.index = index;
        this.originalStart = { ...start };
        this.originalEnd = { ...end };
        this.start = { ...start };
        this.end = { ...end };
        
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        this.length = Math.sqrt(dx * dx + dy * dy);
        this.angle = Math.atan2(dy, dx);
        
        const volume = this.length * WOOD_PROPERTIES.BEAM_WIDTH * WOOD_PROPERTIES.BEAM_HEIGHT;
        this.mass = volume * WOOD_PROPERTIES.DENSITY;
        this.baseWeight = this.mass * STABILITY_PROPERTIES.GRAVITY;
        
        this.loadFactor = params.loadFactor || 1.0;
        this.weight = this.baseWeight * this.loadFactor;
        this.gapEffect = 1.0;
        
        this.axialForce = 0;
        this.bendingMoment = 0;
        this.stress = 0;
        this.safetyFactor = 0;
        
        this.axialDeflection = 0;
        this.bendingDeflection = 0;
        this.jointDeflection = 0;
        this.totalDeformation = 0;
        
        this.displacedStart = { ...start };
        this.displacedEnd = { ...end };
    }

    calculateStress(horizontalThrust, gapWeakeningFactor, archParams) {
        const effectiveThrust = horizontalThrust * this.gapEffect;
        this.axialForce = effectiveThrust / Math.cos(this.angle);
        
        const midPoint = (this.originalStart.x + this.originalEnd.x) / 2;
        const { archSpan, archRise, totalWeight } = archParams;
        const normalizedX = Math.abs(midPoint) / (archSpan / 2);
        
        this.bendingMoment = (totalWeight / 2) * (archSpan / 2 - Math.abs(midPoint)) * 
                            (1 - normalizedX * 0.5) * gapWeakeningFactor;
        
        const axialStress = this.axialForce / WOOD_PROPERTIES.CROSS_SECTION_AREA;
        const bendingStress = this.bendingMoment / WOOD_PROPERTIES.SECTION_MODULUS;
        this.stress = Math.abs(axialStress) + Math.abs(bendingStress);
        this.safetyFactor = WOOD_PROPERTIES.STRENGTH / this.stress;
    }

    calculateDeformation(jointGap, gapMultiplier) {
        this.axialDeflection = Math.abs(
            (this.axialForce * this.length) / (WOOD_PROPERTIES.MODULUS * WOOD_PROPERTIES.CROSS_SECTION_AREA)
        );
        
        this.bendingDeflection = Math.abs(
            (5 * this.weight * Math.pow(this.length, 4)) / 
            (384 * WOOD_PROPERTIES.MODULUS * WOOD_PROPERTIES.MOMENT_OF_INERTIA)
        );
        
        this.jointDeflection = jointGap * 0.5 * (1 / this.gapEffect);
        
        this.totalDeformation = (this.axialDeflection + this.bendingDeflection + this.jointDeflection) * gapMultiplier;
    }

    updateDisplacedPosition(startJoint, endJoint) {
        this.displacedStart = {
            x: this.originalStart.x + (startJoint?.displacement.x || 0),
            y: this.originalStart.y + (startJoint?.displacement.y || 0)
        };
        this.displacedEnd = {
            x: this.originalEnd.x + (endJoint?.displacement.x || 0),
            y: this.originalEnd.y + (endJoint?.displacement.y || 0)
        };
        this.start = { ...this.displacedStart };
        this.end = { ...this.displacedEnd };
    }

    toJSON() {
        return {
            index: this.index,
            length: this.length,
            angle: this.angle,
            mass: this.mass,
            weight: this.weight,
            loadFactor: this.loadFactor,
            gapEffect: this.gapEffect,
            axialForce: this.axialForce,
            bendingMoment: this.bendingMoment,
            stress: this.stress,
            safetyFactor: this.safetyFactor,
            deformation: this.totalDeformation,
            axialDeflection: this.axialDeflection,
            bendingDeflection: this.bendingDeflection,
            jointDeflection: this.jointDeflection,
            originalStart: this.originalStart,
            originalEnd: this.originalEnd,
            displacedStart: this.displacedStart,
            displacedEnd: this.displacedEnd
        };
    }
}

// ==========================================================================
// 稳定分析类 - BridgeStabilityAnalyzer
// 处理摩擦稳定、倾覆稳定验算
// ==========================================================================
class BridgeStabilityAnalyzer {
    constructor(params) {
        this.params = params;
        this.frictionSafetyFactor = 0;
        this.frictionStability = 0;
        this.overturningSafetyFactor = 0;
        this.overturningStability = 0;
        this.shearForce = 0;
        this.asymmetricMoment = 0;
    }

    calculateFrictionStability(beams, joints, jointGap) {
        const { archSpan, archRise } = this.params;
        const totalWeight = beams.reduce((sum, beam) => sum + beam.weight, 0);
        
        const horizontalThrust = (totalWeight * archSpan) / (8 * archRise);
        const normalForce = totalWeight / 2;
        
        const effectiveFrictionCoeff = STABILITY_PROPERTIES.FRICTION_COEFFICIENT * (1 - jointGap * 20);
        const maximumFrictionForce = Math.max(0, effectiveFrictionCoeff) * normalForce;
        
        this.frictionSafetyFactor = maximumFrictionForce / horizontalThrust;
        this.frictionStability = Math.min(100, this.frictionSafetyFactor * 50);
        
        return {
            horizontalThrust,
            normalForce,
            effectiveFrictionCoeff,
            maximumFrictionForce,
            safetyFactor: this.frictionSafetyFactor,
            stability: this.frictionStability
        };
    }

    calculateOverturningStability(beams, asymmetricLoad) {
        const { archSpan, archRise } = this.params;
        const totalWeight = beams.reduce((sum, beam) => sum + beam.weight, 0);
        
        let leftMoment = 0;
        let rightMoment = 0;
        
        beams.forEach((beam) => {
            const midPoint = (beam.originalStart.x + beam.originalEnd.x) / 2;
            const moment = beam.weight * Math.abs(midPoint);
            
            if (midPoint < 0) {
                leftMoment += moment;
            } else {
                rightMoment += moment;
            }
        });
        
        const restoringMoment = totalWeight * (archSpan / 4);
        const baseMoment = Math.abs(rightMoment - leftMoment);
        const minMoment = totalWeight * archSpan * 0.001;
        this.asymmetricMoment = Math.max(baseMoment, minMoment) * (1 + asymmetricLoad);
        
        this.overturningSafetyFactor = Math.min(10, restoringMoment / Math.max(this.asymmetricMoment, 0.001));
        this.overturningStability = Math.min(100, (this.overturningSafetyFactor / 2) * 100);
        
        const totalMoment = totalWeight * archRise;
        this.shearForce = (rightMoment - leftMoment) / archRise;
        
        return {
            leftMoment,
            rightMoment,
            restoringMoment,
            overturningMoment: this.asymmetricMoment,
            safetyFactor: this.overturningSafetyFactor,
            stability: this.overturningStability,
            shearForce: this.shearForce
        };
    }

    getSafetyLevel() {
        const avgSafety = (this.overturningSafetyFactor + this.frictionSafetyFactor) / 2;
        if (avgSafety >= 2) {
            return 'safe';
        } else if (avgSafety >= 1.5) {
            return 'warning';
        } else {
            return 'danger';
        }
    }

    toJSON() {
        return {
            frictionSafetyFactor: this.frictionSafetyFactor,
            frictionStability: this.frictionStability,
            overturningSafetyFactor: this.overturningSafetyFactor,
            overturningStability: this.overturningStability,
            shearForce: this.shearForce,
            asymmetricMoment: this.asymmetricMoment,
            safetyLevel: this.getSafetyLevel()
        };
    }
}

// ==========================================================================
// 节点位移存储类 - JointDisplacementStore
// 统一管理节点位移数据，支持快照、查询、导出
// ==========================================================================
class JointDisplacementStore {
    constructor() {
        this.displacements = [];
        this.history = [];
    }

    record(joints, timestamp = Date.now()) {
        const record = {
            timestamp,
            joints: joints.map(j => j.toJSON())
        };
        this.displacements = record.joints;
        this.history.push(record);
        return record;
    }

    getByIndex(index) {
        return this.displacements[index] || null;
    }

    getMaxDisplacement() {
        if (this.displacements.length === 0) return { x: 0, y: 0, magnitude: 0 };
        
        let maxMag = 0;
        let maxDisp = { x: 0, y: 0 };
        
        this.displacements.forEach(j => {
            const mag = Math.sqrt(j.displacementX * j.displacementX + j.displacementY * j.displacementY);
            if (mag > maxMag) {
                maxMag = mag;
                maxDisp = { x: j.displacementX, y: j.displacementY };
            }
        });
        
        return { ...maxDisp, magnitude: maxMag };
    }

    getAverageGapEffect() {
        if (this.displacements.length === 0) return 1.0;
        const nonSupportJoints = this.displacements.filter(j => !j.isSupport);
        if (nonSupportJoints.length === 0) return 1.0;
        return nonSupportJoints.reduce((sum, j) => sum + j.gapEffect, 0) / nonSupportJoints.length;
    }

    exportCSV() {
        let csv = '节点编号,原始X(m),原始Y(m),位移后X(m),位移后Y(m),X位移(m),Y位移(m),间隙影响系数,轴力(N),弯矩(N·m),剪力(N)\n';
        this.displacements.forEach(j => {
            csv += `${j.index},${j.originalX},${j.originalY},${j.displacedX},${j.displacedY},${j.displacementX},${j.displacementY},${j.gapEffect},${j.axialForce},${j.bendingMoment},${j.shearForce}\n`;
        });
        return csv;
    }

    toJSON() {
        return [...this.displacements];
    }
}

// ==========================================================================
// 间隙承载力计算器 - GapBasedCapacityCalculator
// 专门处理与间隙相关的承载力计算
// ==========================================================================
class GapBasedCapacityCalculator {
    constructor(params) {
        this.params = params;
    }

    getGapWeakeningFactor(jointGap) {
        return Math.max(0.3, 1 - jointGap * 30);
    }

    getGapMultiplier(jointGap) {
        return 1 + jointGap * 50;
    }

    getGapFactor(jointGap) {
        return Math.max(0.2, 1 - jointGap * 40);
    }

    calculateEffectiveHorizontalThrust(totalWeight, archSpan, archRise, avgGapEffect) {
        const baseThrust = (totalWeight * archSpan) / (8 * archRise);
        return baseThrust * avgGapEffect;
    }

    calculateLoadCapacity(beams, jointGap, params) {
        let minSafetyFactor = Infinity;
        beams.forEach((beam) => {
            if (beam.safetyFactor < minSafetyFactor) {
                minSafetyFactor = beam.safetyFactor;
            }
        });

        const { archSpan, archRise, beamCount } = params;
        const spanRatio = archRise / archSpan;
        const spanFactor = Math.max(0.3, 1 - Math.abs(spanRatio - 0.25) * 2);
        const beamFactor = Math.min(1.5, beamCount / 10);
        const gapFactor = this.getGapFactor(jointGap);

        const baseCapacity = 500;
        const loadCapacity = baseCapacity * spanFactor * beamFactor * gapFactor * (minSafetyFactor / 3);
        const safetyFactor = minSafetyFactor * gapFactor;

        return {
            loadCapacity,
            safetyFactor,
            spanFactor,
            beamFactor,
            gapFactor,
            minBeamSafetyFactor: minSafetyFactor
        };
    }
}

// ==========================================================================
// 古代桥梁主框架 - AncientBridgeFramework
// 统一协调所有模块，提供简洁的对外接口
// ==========================================================================
class AncientBridgeFramework {
    constructor(params) {
        this.params = {
            archSpan: 20,
            beamCount: 12,
            archRise: 5,
            jointGap: 0,
            asymmetricLoad: 0,
            ...params
        };

        this.archPoints = [];
        this.joints = [];
        this.beams = [];
        this.maxDeformation = 0;
        this.loadCapacity = 0;
        this.safetyFactor = 0;

        this.stabilityAnalyzer = new BridgeStabilityAnalyzer(this.params);
        this.capacityCalculator = new GapBasedCapacityCalculator(this.params);
        this.displacementStore = new JointDisplacementStore();

        this._materials = { ...WOOD_PROPERTIES };
        this._jointProps = { ...JOINT_PROPERTIES };
        this._stabilityProps = { ...STABILITY_PROPERTIES };
    }

    updateParams(params) {
        this.params = { ...this.params, ...params };
        this.stabilityAnalyzer.params = this.params;
        this.calculateStructure();
    }

    calculateStructure() {
        this._generateArchGeometry();
        this._createJoints();
        this._createBeams();
        this._calculateJointStiffness();
        this._calculateInternalForces();
        this._calculateDeformations();
        this._calculateJointDisplacements();
        this._updateBeamDisplacements();
        this._calculateLoadCapacity();
        this._calculateStability();
        this._recordDisplacements();
    }

    _generateArchGeometry() {
        const { archSpan, archRise, beamCount } = this.params;
        this.archPoints = [];
        
        for (let i = 0; i <= beamCount; i++) {
            const x = -archSpan / 2 + (i / beamCount) * archSpan;
            const normalizedX = x / (archSpan / 2);
            const y = archRise * (1 - normalizedX * normalizedX);
            this.archPoints.push({ x, y });
        }
    }

    _createJoints() {
        this.joints = this.archPoints.map((point, index) => {
            const isSupport = index === 0 || index === this.archPoints.length - 1;
            return new MortiseTenonJoint(index, point, isSupport);
        });
    }

    _createBeams() {
        this.beams = [];
        const { archSpan, asymmetricLoad } = this.params;
        
        for (let i = 0; i < this.archPoints.length - 1; i++) {
            const start = this.archPoints[i];
            const end = this.archPoints[i + 1];
            const midPoint = (start.x + end.x) / 2;
            const loadFactor = 1 + asymmetricLoad * (midPoint / (archSpan / 2));
            
            this.beams.push(new WoodenBeam(i, start, end, { loadFactor }));
        }
    }

    _calculateJointStiffness() {
        const { jointGap } = this.params;
        this.joints.forEach(joint => joint.calculateStiffness(jointGap));
    }

    _calculateInternalForces() {
        const { jointGap } = this.params;
        const totalWeight = this.beams.reduce((sum, beam) => sum + beam.weight, 0);
        const gapWeakeningFactor = this.capacityCalculator.getGapWeakeningFactor(jointGap);
        
        const avgGapEffects = this.beams.map((beam, index) => {
            const leftJoint = this.joints[index];
            const rightJoint = this.joints[index + 1];
            const avgGapEffect = (leftJoint.gapEffect + rightJoint.gapEffect) / 2;
            beam.gapEffect = avgGapEffect;
            return avgGapEffect;
        });
        
        const { archSpan, archRise } = this.params;
        const baseThrust = (totalWeight * archSpan) / (8 * archRise);
        
        const archParams = {
            archSpan,
            archRise,
            totalWeight
        };
        
        this.beams.forEach((beam, index) => {
            const effectiveThrust = baseThrust * beam.gapEffect;
            beam.calculateStress(effectiveThrust, gapWeakeningFactor, archParams);
            
            this.joints[index].axialForce += beam.axialForce * 0.5;
            this.joints[index + 1].axialForce += beam.axialForce * 0.5;
            this.joints[index].bendingMoment += beam.bendingMoment * 0.5;
            this.joints[index + 1].bendingMoment += beam.bendingMoment * 0.5;
        });
    }

    _calculateDeformations() {
        const { jointGap } = this.params;
        const gapMultiplier = this.capacityCalculator.getGapMultiplier(jointGap);
        
        let maxDeform = 0;
        this.beams.forEach(beam => {
            beam.calculateDeformation(jointGap, gapMultiplier);
            if (beam.totalDeformation > maxDeform) {
                maxDeform = beam.totalDeformation;
            }
        });
        this.maxDeformation = maxDeform;
    }

    _calculateJointDisplacements() {
        const { jointGap, asymmetricLoad, archSpan } = this.params;
        
        this.joints.forEach(joint => {
            joint.calculateDisplacement(jointGap, asymmetricLoad, archSpan, this.maxDeformation);
        });
    }

    _updateBeamDisplacements() {
        this.beams.forEach((beam, index) => {
            beam.updateDisplacedPosition(this.joints[index], this.joints[index + 1]);
        });
    }

    _calculateLoadCapacity() {
        const { jointGap } = this.params;
        const result = this.capacityCalculator.calculateLoadCapacity(
            this.beams, jointGap, this.params
        );
        this.loadCapacity = result.loadCapacity;
        this.safetyFactor = result.safetyFactor;
        this._capacityBreakdown = result;
    }

    _calculateStability() {
        const { jointGap, asymmetricLoad } = this.params;
        this.stabilityAnalyzer.calculateFrictionStability(this.beams, this.joints, jointGap);
        this.stabilityAnalyzer.calculateOverturningStability(this.beams, asymmetricLoad);
    }

    _recordDisplacements() {
        this.displacementStore.record(this.joints);
    }

    getAnalysisResults() {
        return {
            loadCapacity: this.loadCapacity.toFixed(1),
            maxDeformation: (this.maxDeformation * 100).toFixed(3),
            safetyFactor: this.safetyFactor.toFixed(2),
            frictionStability: this.stabilityAnalyzer.frictionStability.toFixed(1),
            overturningSafetyFactor: this.stabilityAnalyzer.overturningSafetyFactor.toFixed(2),
            overturningStability: this.stabilityAnalyzer.overturningStability.toFixed(1),
            shearForce: this.stabilityAnalyzer.shearForce.toFixed(1),
            jointGap: this.params.jointGap.toFixed(4),
            asymmetricLoad: this.params.asymmetricLoad.toFixed(2),
            safetyLevel: this.stabilityAnalyzer.getSafetyLevel(),
            averageGapEffect: this.displacementStore.getAverageGapEffect().toFixed(3),
            beamStresses: this.beams.map(b => ({
                index: b.index,
                stress: (b.stress / 1e6).toFixed(2),
                safetyFactor: b.safetyFactor.toFixed(2),
                gapEffect: b.gapEffect.toFixed(2),
                loadFactor: b.loadFactor.toFixed(2),
                deformation: (b.totalDeformation * 1000).toFixed(3)
            }))
        };
    }

    getSnapshotData() {
        return {
            frameworkVersion: '2.0.0',
            timestamp: Date.now(),
            params: { ...this.params },
            materials: { ...this._materials },
            beams: this.beams.map(b => b.toJSON()),
            joints: this.displacementStore.toJSON(),
            archPoints: [...this.archPoints],
            displacedArchPoints: this.joints.map(j => ({ x: j.position.x, y: j.position.y })),
            analysis: this.getAnalysisResults(),
            stability: this.stabilityAnalyzer.toJSON(),
            capacity: {
                loadCapacity: this.loadCapacity,
                safetyFactor: this.safetyFactor,
                breakdown: this._capacityBreakdown
            },
            displacementSummary: {
                maxDisplacement: this.displacementStore.getMaxDisplacement(),
                averageGapEffect: this.displacementStore.getAverageGapEffect()
            }
        };
    }

    getDisplacementStore() {
        return this.displacementStore;
    }

    exportDisplacementsCSV() {
        return this.displacementStore.exportCSV();
    }
}

// ==========================================================================
// 导出兼容层 - 保持与原有BridgePhysics的接口兼容
// ==========================================================================
class BridgePhysics extends AncientBridgeFramework {
    constructor(params) {
        super(params);
    }

    get jointDisplacements() {
        return this.displacementStore.toJSON();
    }

    get stresses() {
        return this.beams.map(b => b.stress);
    }

    get deformations() {
        return this.beams.map(b => b.totalDeformation);
    }

    get frictionStability() {
        return this.stabilityAnalyzer.frictionStability;
    }

    get frictionSafetyFactor() {
        return this.stabilityAnalyzer.frictionSafetyFactor;
    }

    get overturningSafetyFactor() {
        return this.stabilityAnalyzer.overturningSafetyFactor;
    }

    get overturningStability() {
        return this.stabilityAnalyzer.overturningStability;
    }

    get shearForce() {
        return this.stabilityAnalyzer.shearForce;
    }

    get asymmetricMoment() {
        return this.stabilityAnalyzer.asymmetricMoment;
    }

    calculateJointStiffness() { this._calculateJointStiffness(); }
    calculateInternalForces() { this._calculateInternalForces(); }
    calculateDeformations() { this._calculateDeformations(); }
    calculateJointDisplacements() { this._calculateJointDisplacements(); }
    calculateLoadCapacity() { this._calculateLoadCapacity(); }
    calculateFrictionStability() {
        this.stabilityAnalyzer.calculateFrictionStability(this.beams, this.joints, this.params.jointGap);
    }
    calculateOverturningStability() {
        this.stabilityAnalyzer.calculateOverturningStability(this.beams, this.params.asymmetricLoad);
    }
}

// ==========================================================================
// 浏览器环境：挂载到window对象
// Node.js环境：导出模块
// ==========================================================================
if (typeof window !== 'undefined') {
    window.AncientBridgeFramework = AncientBridgeFramework;
    window.MortiseTenonJoint = MortiseTenonJoint;
    window.WoodenBeam = WoodenBeam;
    window.BridgeStabilityAnalyzer = BridgeStabilityAnalyzer;
    window.JointDisplacementStore = JointDisplacementStore;
    window.GapBasedCapacityCalculator = GapBasedCapacityCalculator;
    window.BridgePhysics = BridgePhysics;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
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
    };
}
