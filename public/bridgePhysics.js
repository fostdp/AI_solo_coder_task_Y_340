class BridgePhysics {
    constructor(params) {
        this.params = {
            archSpan: 20,
            beamCount: 12,
            archRise: 5,
            jointGap: 0,
            asymmetricLoad: 0,
            ...params
        };
        
        this.WOOD_DENSITY = 500;
        this.WOOD_MODULUS = 10e9;
        this.WOOD_STRENGTH = 40e6;
        this.BEAM_WIDTH = 0.3;
        this.BEAM_HEIGHT = 0.4;
        this.FRICTION_COEFFICIENT = 0.6;
        this.GRAVITY = 9.81;
        this.JOINT_STIFFNESS = 1e8;
        
        this.beams = [];
        this.joints = [];
        this.stresses = [];
        this.deformations = [];
        this.jointDisplacements = [];
    }
    
    updateParams(params) {
        this.params = { ...this.params, ...params };
        this.calculateStructure();
    }
    
    calculateStructure() {
        this.generateArchPoints();
        this.generateBeams();
        this.calculateJointStiffness();
        this.calculateInternalForces();
        this.calculateDeformations();
        this.calculateJointDisplacements();
        this.calculateLoadCapacity();
        this.calculateFrictionStability();
        this.calculateOverturningStability();
    }
    
    generateArchPoints() {
        const { archSpan, archRise, beamCount } = this.params;
        this.archPoints = [];
        
        for (let i = 0; i <= beamCount; i++) {
            const x = -archSpan / 2 + (i / beamCount) * archSpan;
            const normalizedX = x / (archSpan / 2);
            const y = archRise * (1 - normalizedX * normalizedX);
            this.archPoints.push({ x, y });
        }
    }
    
    generateBeams() {
        this.beams = [];
        const { archSpan, archRise, beamCount, asymmetricLoad } = this.params;
        
        for (let i = 0; i < this.archPoints.length - 1; i++) {
            const start = this.archPoints[i];
            const end = this.archPoints[i + 1];
            
            const dx = end.x - start.x;
            const dy = end.y - start.y;
            const length = Math.sqrt(dx * dx + dy * dy);
            const angle = Math.atan2(dy, dx);
            
            const volume = length * this.BEAM_WIDTH * this.BEAM_HEIGHT;
            const mass = volume * this.WOOD_DENSITY;
            
            const midPoint = (start.x + end.x) / 2;
            const loadFactor = 1 + asymmetricLoad * (midPoint / (archSpan / 2));
            
            this.beams.push({
                index: i,
                start: { ...start },
                end: { ...end },
                originalStart: { ...start },
                originalEnd: { ...end },
                length,
                angle,
                mass,
                weight: mass * this.GRAVITY * loadFactor,
                loadFactor,
                stress: 0,
                deformation: 0,
                axialDeflection: 0,
                bendingDeflection: 0
            });
        }
        
        this.generateJoints();
    }
    
    generateJoints() {
        this.joints = [];
        
        for (let i = 0; i < this.archPoints.length; i++) {
            const point = this.archPoints[i];
            const isSupport = i === 0 || i === this.archPoints.length - 1;
            
            this.joints.push({
                index: i,
                position: { ...point },
                originalPosition: { ...point },
                displacement: { x: 0, y: 0 },
                isSupport,
                force: { x: 0, y: 0 },
                reaction: { x: 0, y: 0 },
                stiffness: 0,
                gapEffect: 0
            });
        }
    }
    
    calculateJointStiffness() {
        const { jointGap } = this.params;
        const gapThreshold = 0.01;
        
        this.joints.forEach((joint, index) => {
            if (joint.isSupport) {
                joint.stiffness = this.JOINT_STIFFNESS * 10;
                joint.gapEffect = 1.0;
            } else {
                const gapEffect = Math.max(0.1, 1 - (jointGap / gapThreshold) * 0.9);
                joint.stiffness = this.JOINT_STIFFNESS * gapEffect;
                joint.gapEffect = gapEffect;
            }
        });
    }
    
    calculateInternalForces() {
        const { archSpan, archRise, jointGap } = this.params;
        const totalWeight = this.beams.reduce((sum, beam) => sum + beam.weight, 0);
        
        const horizontalThrust = (totalWeight * archSpan) / (8 * archRise);
        
        const gapWeakeningFactor = Math.max(0.3, 1 - jointGap * 30);
        
        this.beams.forEach((beam, index) => {
            const midPoint = (beam.start.x + beam.end.x) / 2;
            const normalizedX = Math.abs(midPoint) / (archSpan / 2);
            
            const leftJoint = this.joints[index];
            const rightJoint = this.joints[index + 1];
            const avgGapEffect = (leftJoint.gapEffect + rightJoint.gapEffect) / 2;
            
            const effectiveHorizontalThrust = horizontalThrust * avgGapEffect;
            
            const axialForce = effectiveHorizontalThrust / Math.cos(beam.angle);
            const bendingMoment = (totalWeight / 2) * (archSpan / 2 - Math.abs(midPoint)) * (1 - normalizedX * 0.5) * gapWeakeningFactor;
            
            const crossSectionArea = this.BEAM_WIDTH * this.BEAM_HEIGHT;
            const sectionModulus = (this.BEAM_WIDTH * this.BEAM_HEIGHT * this.BEAM_HEIGHT) / 6;
            
            const axialStress = axialForce / crossSectionArea;
            const bendingStress = bendingMoment / sectionModulus;
            
            beam.stress = Math.abs(axialStress) + Math.abs(bendingStress);
            beam.axialForce = axialForce;
            beam.bendingMoment = bendingMoment;
            beam.gapEffect = avgGapEffect;
            
            this.stresses[index] = beam.stress;
        });
    }
    
    calculateDeformations() {
        this.deformations = [];
        let maxDeformation = 0;
        
        const { jointGap } = this.params;
        const gapMultiplier = 1 + jointGap * 50;
        
        this.beams.forEach((beam) => {
            const crossSectionArea = this.BEAM_WIDTH * this.BEAM_HEIGHT;
            const momentOfInertia = (this.BEAM_WIDTH * Math.pow(this.BEAM_HEIGHT, 3)) / 12;
            
            const axialDeformation = (beam.axialForce * beam.length) / (this.WOOD_MODULUS * crossSectionArea);
            
            const bendingDeformation = (5 * beam.weight * Math.pow(beam.length, 4)) / 
                (384 * this.WOOD_MODULUS * momentOfInertia);
            
            const jointDeformation = jointGap * 0.5 * (1 / beam.gapEffect);
            
            beam.axialDeflection = Math.abs(axialDeformation);
            beam.bendingDeflection = Math.abs(bendingDeformation);
            beam.deformation = (beam.axialDeflection + beam.bendingDeflection + jointDeformation) * gapMultiplier;
            
            this.deformations[beam.index] = beam.deformation;
            
            if (beam.deformation > maxDeformation) {
                maxDeformation = beam.deformation;
            }
        });
        
        this.maxDeformation = maxDeformation;
    }
    
    calculateJointDisplacements() {
        this.jointDisplacements = [];
        const { jointGap, asymmetricLoad, archSpan } = this.params;
        
        this.joints.forEach((joint, index) => {
            if (joint.isSupport) {
                joint.displacement = { x: 0, y: 0 };
            } else {
                const xPos = joint.position.x;
                const normalizedX = xPos / (archSpan / 2);
                
                const loadEffect = asymmetricLoad * normalizedX * 0.05;
                
                const yDisp = -this.maxDeformation * (1 - Math.abs(normalizedX)) * joint.gapEffect;
                const xDisp = loadEffect * joint.gapEffect + (Math.random() - 0.5) * jointGap * 0.1;
                
                joint.displacement = { x: xDisp, y: yDisp };
                joint.position = {
                    x: joint.originalPosition.x + xDisp,
                    y: joint.originalPosition.y + yDisp
                };
            }
            
            this.jointDisplacements.push({
                index,
                originalX: joint.originalPosition.x,
                originalY: joint.originalPosition.y,
                displacedX: joint.position.x,
                displacedY: joint.position.y,
                displacementX: joint.displacement.x,
                displacementY: joint.displacement.y,
                gapEffect: joint.gapEffect
            });
        });
    }
    
    calculateLoadCapacity() {
        const { archSpan, archRise, beamCount, jointGap } = this.params;
        
        let minSafetyFactor = Infinity;
        this.beams.forEach((beam) => {
            const safetyFactor = this.WOOD_STRENGTH / beam.stress;
            beam.safetyFactor = safetyFactor;
            if (safetyFactor < minSafetyFactor) {
                minSafetyFactor = safetyFactor;
            }
        });
        
        const spanRatio = archRise / archSpan;
        const spanFactor = Math.max(0.3, 1 - Math.abs(spanRatio - 0.25) * 2);
        const beamFactor = Math.min(1.5, beamCount / 10);
        const gapFactor = Math.max(0.2, 1 - jointGap * 40);
        
        const baseCapacity = 500;
        this.loadCapacity = baseCapacity * spanFactor * beamFactor * gapFactor * (minSafetyFactor / 3);
        this.safetyFactor = minSafetyFactor * gapFactor;
    }
    
    calculateFrictionStability() {
        const { archSpan, archRise, jointGap } = this.params;
        const totalWeight = this.beams.reduce((sum, beam) => sum + beam.weight, 0);
        
        const horizontalThrust = (totalWeight * archSpan) / (8 * archRise);
        const normalForce = totalWeight / 2;
        
        const effectiveFrictionCoeff = this.FRICTION_COEFFICIENT * (1 - jointGap * 20);
        const maximumFrictionForce = Math.max(0, effectiveFrictionCoeff) * normalForce;
        
        this.frictionStability = Math.min(100, (maximumFrictionForce / horizontalThrust) * 100);
        this.frictionSafetyFactor = maximumFrictionForce / horizontalThrust;
    }
    
    calculateOverturningStability() {
        const { archSpan, archRise, asymmetricLoad } = this.params;
        const totalWeight = this.beams.reduce((sum, beam) => sum + beam.weight, 0);
        
        let leftMoment = 0;
        let rightMoment = 0;
        
        this.beams.forEach((beam) => {
            const midPoint = (beam.start.x + beam.end.x) / 2;
            const moment = beam.weight * Math.abs(midPoint);
            
            if (midPoint < 0) {
                leftMoment += moment;
            } else {
                rightMoment += moment;
            }
        });
        
        const restoringMoment = totalWeight * (archSpan / 4);
        const overturningMoment = Math.abs(rightMoment - leftMoment) * (1 + asymmetricLoad);
        
        this.overturningSafetyFactor = restoringMoment / Math.max(overturningMoment, 0.001);
        this.overturningStability = Math.min(100, (this.overturningSafetyFactor / 2) * 100);
        
        const totalMoment = totalWeight * archRise;
        const shearForce = (rightMoment - leftMoment) / archRise;
        this.shearForce = shearForce;
        this.asymmetricMoment = overturningMoment;
    }
    
    getAnalysisResults() {
        return {
            loadCapacity: this.loadCapacity.toFixed(1),
            maxDeformation: (this.maxDeformation * 100).toFixed(3),
            safetyFactor: this.safetyFactor.toFixed(2),
            frictionStability: this.frictionStability.toFixed(1),
            overturningSafetyFactor: this.overturningSafetyFactor.toFixed(2),
            overturningStability: this.overturningStability.toFixed(1),
            shearForce: this.shearForce.toFixed(1),
            jointGap: this.params.jointGap.toFixed(4),
            asymmetricLoad: this.params.asymmetricLoad.toFixed(2),
            beamStresses: this.beams.map(b => ({
                index: b.index,
                stress: (b.stress / 1e6).toFixed(2),
                safetyFactor: b.safetyFactor.toFixed(2),
                gapEffect: b.gapEffect.toFixed(2),
                loadFactor: b.loadFactor.toFixed(2)
            }))
        };
    }
    
    getSnapshotData() {
        return {
            params: { ...this.params },
            beams: this.beams.map(b => ({
                index: b.index,
                originalStart: b.originalStart,
                originalEnd: b.originalEnd,
                displacedStart: {
                    x: b.originalStart.x + (this.joints[b.index]?.displacement.x || 0),
                    y: b.originalStart.y + (this.joints[b.index]?.displacement.y || 0)
                },
                displacedEnd: {
                    x: b.originalEnd.x + (this.joints[b.index + 1]?.displacement.x || 0),
                    y: b.originalEnd.y + (this.joints[b.index + 1]?.displacement.y || 0)
                },
                stress: b.stress,
                deformation: b.deformation,
                axialDeflection: b.axialDeflection,
                bendingDeflection: b.bendingDeflection,
                axialForce: b.axialForce,
                bendingMoment: b.bendingMoment,
                safetyFactor: b.safetyFactor,
                gapEffect: b.gapEffect
            })),
            joints: this.jointDisplacements,
            archPoints: this.archPoints,
            displacedArchPoints: this.joints.map(j => ({ x: j.position.x, y: j.position.y })),
            analysis: this.getAnalysisResults(),
            stability: {
                frictionSafetyFactor: this.frictionSafetyFactor,
                overturningSafetyFactor: this.overturningSafetyFactor,
                shearForce: this.shearForce,
                asymmetricMoment: this.asymmetricMoment
            }
        };
    }
}
