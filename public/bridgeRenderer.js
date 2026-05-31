class BridgeRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.physics = null;
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        this.deformationScale = 50;
        
        this.animationProgress = 0;
        this.isAnimating = false;
        this.isPaused = false;
        this.animationId = null;
        this.animationSpeed = 0.02;
        
        this.showStressColors = true;
        this.showOriginalOutline = true;
        this.showDisplacementVectors = false;
        this.showDeformation = true;
        
        this.particles = [];
        this.hoistingRopes = [];
        this.buildSounds = [];
        this.archRings = [];
        this.woodGrainPattern = this.createWoodGrainPattern();
    }
    
    setPhysics(physics) {
        this.physics = physics;
        this.calculateViewTransform();
    }
    
    calculateViewTransform() {
        if (!this.physics || !this.physics.beams.length) return;
        
        const padding = 50;
        const canvasWidth = this.canvas.width - padding * 2;
        const canvasHeight = this.canvas.height - padding * 2;
        
        const { archSpan, archRise } = this.physics.params;
        const extraHeight = this.physics.maxDeformation * this.deformationScale * 2;
        const scaleX = canvasWidth / (archSpan * 1.2);
        const scaleY = canvasHeight / (archRise * 2 + extraHeight / this.scale);
        
        this.scale = Math.min(scaleX, scaleY);
        this.offsetX = this.canvas.width / 2;
        this.offsetY = this.canvas.height - padding - archRise * this.scale;
    }
    
    toCanvasPoint(point) {
        return {
            x: this.offsetX + point.x * this.scale,
            y: this.offsetY - point.y * this.scale
        };
    }
    
    toDisplacedCanvasPoint(originalPoint, displacement) {
        const scale = this.showDeformation ? this.deformationScale : 1;
        return {
            x: this.offsetX + (originalPoint.x + displacement.x * scale) * this.scale,
            y: this.offsetY - (originalPoint.y + displacement.y * scale) * this.scale
        };
    }
    
    drawBackground() {
        const ctx = this.ctx;
        const gradient = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, '#87ceeb');
        gradient.addColorStop(0.6, '#e0f0ff');
        gradient.addColorStop(0.6, '#8b7355');
        gradient.addColorStop(1, '#6b5344');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        ctx.fillStyle = '#5a4a3a';
        ctx.beginPath();
        ctx.moveTo(0, this.canvas.height * 0.6);
        for (let x = 0; x <= this.canvas.width; x += 20) {
            ctx.lineTo(x, this.canvas.height * 0.6 + Math.sin(x * 0.05) * 5);
        }
        ctx.lineTo(this.canvas.width, this.canvas.height);
        ctx.lineTo(0, this.canvas.height);
        ctx.closePath();
        ctx.fill();
        
        this.drawCloud(100, 60, 40);
        this.drawCloud(300, 40, 50);
        this.drawCloud(600, 70, 35);
        this.drawCloud(750, 50, 45);
    }
    
    drawCloud(x, y, size) {
        const ctx = this.ctx;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
        ctx.arc(x + size * 0.4, y - size * 0.2, size * 0.4, 0, Math.PI * 2);
        ctx.arc(x + size * 0.8, y, size * 0.5, 0, Math.PI * 2);
        ctx.arc(x + size * 0.4, y + size * 0.1, size * 0.35, 0, Math.PI * 2);
        ctx.fill();
    }
    
    drawAbutments() {
        if (!this.physics) return;
        
        const ctx = this.ctx;
        const { archSpan } = this.physics.params;
        
        const leftBase = this.toCanvasPoint({ x: -archSpan / 2 - 2, y: 0 });
        const rightBase = this.toCanvasPoint({ x: archSpan / 2 + 2, y: 0 });
        const groundY = this.canvas.height * 0.6;
        
        ctx.fillStyle = '#5a4a3a';
        ctx.strokeStyle = '#3a2a1a';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.moveTo(leftBase.x - 30, groundY);
        ctx.lineTo(leftBase.x - 15, leftBase.y);
        ctx.lineTo(leftBase.x + 15, leftBase.y);
        ctx.lineTo(leftBase.x + 30, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(rightBase.x - 30, groundY);
        ctx.lineTo(rightBase.x - 15, rightBase.y);
        ctx.lineTo(rightBase.x + 15, rightBase.y);
        ctx.lineTo(rightBase.x + 30, groundY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        this.drawStoneTexture(leftBase.x - 20, leftBase.y, 40, groundY - leftBase.y);
        this.drawStoneTexture(rightBase.x - 20, rightBase.y, 40, groundY - rightBase.y);
    }
    
    drawStoneTexture(x, y, width, height) {
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        ctx.lineWidth = 1;
        
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(x, y + (i + 1) * height / 4);
            ctx.lineTo(x + width, y + (i + 1) * height / 4);
            ctx.stroke();
        }
    }
    
    getStressColor(stress, maxStress) {
        const ratio = Math.min(stress / maxStress, 1);
        
        if (ratio < 0.3) {
            return this.interpolateColor('#2ecc71', '#f1c40f', ratio / 0.3);
        } else if (ratio < 0.6) {
            return this.interpolateColor('#f1c40f', '#e67e22', (ratio - 0.3) / 0.3);
        } else {
            return this.interpolateColor('#e67e22', '#e74c3c', (ratio - 0.6) / 0.4);
        }
    }
    
    interpolateColor(color1, color2, ratio) {
        const r1 = parseInt(color1.slice(1, 3), 16);
        const g1 = parseInt(color1.slice(3, 5), 16);
        const b1 = parseInt(color1.slice(5, 7), 16);
        
        const r2 = parseInt(color2.slice(1, 3), 16);
        const g2 = parseInt(color2.slice(3, 5), 16);
        const b2 = parseInt(color2.slice(5, 7), 16);
        
        const r = Math.round(r1 + (r2 - r1) * ratio);
        const g = Math.round(g1 + (g2 - g1) * ratio);
        const b = Math.round(b1 + (b2 - b1) * ratio);
        
        return `rgb(${r}, ${g}, ${b})`;
    }

    createWoodGrainPattern() {
        const patternCanvas = document.createElement('canvas');
        patternCanvas.width = 100;
        patternCanvas.height = 20;
        const pctx = patternCanvas.getContext('2d');
        
        const gradient = pctx.createLinearGradient(0, 0, 0, 20);
        gradient.addColorStop(0, '#8B4513');
        gradient.addColorStop(0.3, '#A0522D');
        gradient.addColorStop(0.5, '#8B4513');
        gradient.addColorStop(0.7, '#A0522D');
        gradient.addColorStop(1, '#8B4513');
        
        pctx.fillStyle = gradient;
        pctx.fillRect(0, 0, 100, 20);
        
        pctx.strokeStyle = 'rgba(93, 58, 26, 0.3)';
        pctx.lineWidth = 0.5;
        for (let i = 0; i < 10; i++) {
            pctx.beginPath();
            const y = Math.random() * 20;
            pctx.moveTo(0, y);
            pctx.bezierCurveTo(25, y + (Math.random() - 0.5) * 3, 50, y + (Math.random() - 0.5) * 3, 100, y + (Math.random() - 0.5) * 2);
            pctx.stroke();
        }
        
        return patternCanvas;
    }

    drawWoodGrainBeam(ctx, length, beamWidth, fillColor) {
        if (fillColor === '#8B4513') {
            const pattern = ctx.createPattern(this.woodGrainPattern, 'repeat-x');
            ctx.fillStyle = pattern;
        } else {
            ctx.fillStyle = fillColor;
        }
        ctx.beginPath();
        ctx.roundRect(0, -beamWidth / 2, length, beamWidth, 3);
        ctx.fill();
    }

    drawMortiseTenonJoint(ctx, length, beamWidth) {
        ctx.strokeStyle = '#5D3A1A';
        ctx.lineWidth = 1.5;
        
        const tenonWidth = beamWidth * 0.4;
        const tenonLength = beamWidth * 0.6;
        
        ctx.beginPath();
        ctx.moveTo(tenonLength, -tenonWidth / 2);
        ctx.lineTo(0, -tenonWidth / 2);
        ctx.lineTo(0, tenonWidth / 2);
        ctx.lineTo(tenonLength, tenonWidth / 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(length - tenonLength, -tenonWidth / 2);
        ctx.lineTo(length, -tenonWidth / 2);
        ctx.lineTo(length, tenonWidth / 2);
        ctx.lineTo(length - tenonLength, tenonWidth / 2);
        ctx.stroke();
        
        ctx.fillStyle = '#5D3A1A';
        for (let i = 0; i < 2; i++) {
            ctx.beginPath();
            ctx.arc(tenonLength + i * 8, 0, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(length - tenonLength - i * 8, 0, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    spawnDustParticle(x, y) {
        for (let i = 0; i < 3; i++) {
            this.particles.push({
                x: x + (Math.random() - 0.5) * 20,
                y: y + (Math.random() - 0.5) * 20,
                vx: (Math.random() - 0.5) * 2,
                vy: -Math.random() * 2 - 0.5,
                life: 1,
                size: Math.random() * 4 + 2,
                color: `rgba(139, 115, 85, ${Math.random() * 0.5 + 0.2})`
            });
        }
    }

    updateParticles() {
        this.particles = this.particles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.05;
            p.life -= 0.02;
            return p.life > 0;
        });
    }

    drawParticles() {
        const ctx = this.ctx;
        this.particles.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    }
    
    drawBeam(beam, alpha = 1, maxStress = 1) {
        const ctx = this.ctx;
        
        let start, end;
        if (this.showDeformation && beam.displacedStart && beam.displacedEnd) {
            start = this.toCanvasPoint(beam.displacedStart);
            end = this.toCanvasPoint(beam.displacedEnd);
        } else {
            start = this.toCanvasPoint(beam.start);
            end = this.toCanvasPoint(beam.end);
        }
        
        const beamWidth = 14;
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);
        
        ctx.save();
        ctx.translate(start.x, start.y);
        ctx.rotate(angle);
        ctx.globalAlpha = alpha;
        
        let fillColor = '#8B4513';
        if (this.showStressColors && beam.stress) {
            fillColor = this.getStressColor(beam.stress, maxStress);
        }
        
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
        
        this.drawWoodGrainBeam(ctx, length, beamWidth, fillColor);
        
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#5D3A1A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(0, -beamWidth / 2, length, beamWidth, 3);
        ctx.stroke();
        
        this.drawMortiseTenonJoint(ctx, length, beamWidth);
        
        ctx.strokeStyle = 'rgba(93, 58, 26, 0.3)';
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 4; i++) {
            const lineX = (i + 1) * length / 5;
            ctx.beginPath();
            ctx.moveTo(lineX, -beamWidth / 2 + 2);
            ctx.lineTo(lineX, beamWidth / 2 - 2);
            ctx.stroke();
        }
        
        if (beam.gapEffect !== undefined && beam.gapEffect < 0.8) {
            ctx.fillStyle = 'rgba(231, 76, 60, 0.8)';
            ctx.font = 'bold 8px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText(`间隙: ${((1 - beam.gapEffect) * 100).toFixed(0)}%`, length / 2, -beamWidth / 2 - 3);
        }
        
        ctx.restore();
    }
    
    drawOriginalOutline() {
        if (!this.physics || !this.showOriginalOutline) return;
        
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        
        ctx.beginPath();
        const firstPoint = this.toCanvasPoint(this.physics.archPoints[0]);
        ctx.moveTo(firstPoint.x, firstPoint.y);
        
        for (let i = 1; i < this.physics.archPoints.length; i++) {
            const point = this.toCanvasPoint(this.physics.archPoints[i]);
            ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
    }
    
    drawDisplacedOutline() {
        if (!this.physics || !this.physics.joints) return;
        
        const ctx = this.ctx;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        
        ctx.beginPath();
        const firstJoint = this.physics.joints[0];
        const firstPoint = this.toDisplacedCanvasPoint(firstJoint.originalPosition, firstJoint.displacement);
        ctx.moveTo(firstPoint.x, firstPoint.y);
        
        for (let i = 1; i < this.physics.joints.length; i++) {
            const joint = this.physics.joints[i];
            const point = this.toDisplacedCanvasPoint(joint.originalPosition, joint.displacement);
            ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
    }
    
    drawDisplacementVectors() {
        if (!this.physics || !this.showDisplacementVectors) return;
        
        const ctx = this.ctx;
        const vectorScale = 10;
        
        this.physics.joints.forEach((joint) => {
            if (joint.isSupport) return;
            
            const originalPos = this.toCanvasPoint(joint.originalPosition);
            const displacement = {
                x: joint.displacement.x * vectorScale,
                y: -joint.displacement.y * vectorScale
            };
            
            const magnitude = Math.sqrt(displacement.x * displacement.x + displacement.y * displacement.y);
            if (magnitude < 2) return;
            
            ctx.strokeStyle = '#e74c3c';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(originalPos.x, originalPos.y);
            ctx.lineTo(originalPos.x + displacement.x, originalPos.y + displacement.y);
            ctx.stroke();
            
            const angle = Math.atan2(displacement.y, displacement.x);
            const headLength = 8;
            ctx.beginPath();
            ctx.moveTo(originalPos.x + displacement.x, originalPos.y + displacement.y);
            ctx.lineTo(
                originalPos.x + displacement.x - headLength * Math.cos(angle - Math.PI / 6),
                originalPos.y + displacement.y - headLength * Math.sin(angle - Math.PI / 6)
            );
            ctx.moveTo(originalPos.x + displacement.x, originalPos.y + displacement.y);
            ctx.lineTo(
                originalPos.x + displacement.x - headLength * Math.cos(angle + Math.PI / 6),
                originalPos.y + displacement.y - headLength * Math.sin(angle + Math.PI / 6)
            );
            ctx.stroke();
        });
    }
    
    drawJoints() {
        if (!this.physics) return;
        
        const ctx = this.ctx;
        
        this.physics.joints.forEach((joint, index) => {
            let pos;
            if (this.showDeformation) {
                pos = this.toDisplacedCanvasPoint(joint.originalPosition, joint.displacement);
            } else {
                pos = this.toCanvasPoint(joint.position);
            }
            
            if (joint.isSupport) {
                ctx.fillStyle = '#4a4a4a';
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.strokeStyle = '#2a2a2a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(pos.x - 15, pos.y + 10);
                ctx.lineTo(pos.x + 15, pos.y + 10);
                ctx.stroke();
            } else {
                const gapRatio = joint.gapEffect;
                let jointColor = '#6B4423';
                if (gapRatio < 0.5) {
                    jointColor = '#e74c3c';
                } else if (gapRatio < 0.8) {
                    jointColor = '#f39c12';
                }
                
                ctx.fillStyle = jointColor;
                ctx.strokeStyle = '#4a2a0a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, 6 + (1 - gapRatio) * 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                
                if (joint.displacement && (Math.abs(joint.displacement.x) > 0.001 || Math.abs(joint.displacement.y) > 0.001)) {
                    const originalPos = this.toCanvasPoint(joint.originalPosition);
                    ctx.strokeStyle = 'rgba(231, 76, 60, 0.5)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.setLineDash([2, 2]);
                    ctx.moveTo(originalPos.x, originalPos.y);
                    ctx.lineTo(pos.x, pos.y);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
            }
        });
    }
    
    drawDeck() {
        if (!this.physics || !this.physics.archPoints) return;
        
        const ctx = this.ctx;
        const deckHeight = 3;
        
        let points;
        if (this.showDeformation && this.physics.joints) {
            points = this.physics.joints.map(j => 
                this.toDisplacedCanvasPoint(
                    { x: j.originalPosition.x, y: j.originalPosition.y + deckHeight },
                    j.displacement
                )
            );
        } else {
            points = this.physics.archPoints.map(p => 
                this.toCanvasPoint({ x: p.x, y: p.y + deckHeight })
            );
        }
        
        ctx.fillStyle = '#8B7355';
        ctx.strokeStyle = '#6B5344';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        
        ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y + 10);
        ctx.lineTo(points[0].x, points[0].y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    
    drawOverturningIndicator() {
        if (!this.physics || !this.physics.overturningSafetyFactor) return;
        
        const ctx = this.ctx;
        const { asymmetricLoad, archSpan } = this.physics.params;
        
        if (Math.abs(asymmetricLoad) > 0.1) {
            const centerX = this.canvas.width / 2;
            const indicatorY = 80;
            
            const direction = asymmetricLoad > 0 ? 1 : -1;
            const intensity = Math.min(Math.abs(asymmetricLoad), 1);
            
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(centerX - 100, indicatorY - 15, 200, 30);
            
            const gradient = ctx.createLinearGradient(centerX - 100, 0, centerX + 100, 0);
            gradient.addColorStop(0, '#2ecc71');
            gradient.addColorStop(0.5, '#f1c40f');
            gradient.addColorStop(1, '#e74c3c');
            
            ctx.fillStyle = gradient;
            const fillWidth = 100 * intensity * direction;
            ctx.fillRect(centerX, indicatorY - 12, fillWidth, 24);
            
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(centerX, indicatorY - 15);
            ctx.lineTo(centerX, indicatorY + 15);
            ctx.stroke();
            
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px Microsoft YaHei';
            ctx.textAlign = 'center';
            ctx.fillText(`偏载方向: ${direction > 0 ? '→ 右侧' : '← 左侧'}`, centerX, indicatorY - 25);
            
            const safety = this.physics.overturningSafetyFactor;
            let safetyColor = '#2ecc71';
            if (safety < 1.5) safetyColor = '#e74c3c';
            else if (safety < 2) safetyColor = '#f1c40f';
            
            ctx.fillStyle = safetyColor;
            ctx.font = 'bold 11px Microsoft YaHei';
            ctx.fillText(`倾覆安全系数: ${safety.toFixed(2)}`, centerX, indicatorY + 40);
        }
    }
    
    drawGapIndicator() {
        if (!this.physics) return;
        
        const ctx = this.ctx;
        const { jointGap } = this.physics.params;
        
        if (jointGap > 0) {
            const x = this.canvas.width - 120;
            const y = 80;
            
            ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
            ctx.fillRect(x - 10, y - 20, 130, 70);
            
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 12px Microsoft YaHei';
            ctx.textAlign = 'left';
            ctx.fillText('节点间隙状态', x, y);
            
            let gapStatus = '正常';
            let gapColor = '#2ecc71';
            if (jointGap > 0.005) {
                gapStatus = '松动';
                gapColor = '#f1c40f';
            }
            if (jointGap > 0.015) {
                gapStatus = '松榫危险';
                gapColor = '#e74c3c';
            }
            
            ctx.fillStyle = gapColor;
            ctx.font = 'bold 14px Microsoft YaHei';
            ctx.fillText(gapStatus, x, y + 25);
            
            ctx.fillStyle = '#aaa';
            ctx.font = '11px Microsoft YaHei';
            ctx.fillText(`间隙: ${(jointGap * 1000).toFixed(1)} mm`, x, y + 45);
        }
    }
    
    drawScaffolding() {
        if (!this.physics || this.animationProgress >= 1) return;
        
        const ctx = this.ctx;
        const { archSpan, archRise } = this.physics.params;
        const groundY = this.canvas.height * 0.6;
        
        ctx.strokeStyle = 'rgba(139, 115, 85, 0.4)';
        ctx.lineWidth = 1.5;
        
        for (let i = 0; i <= 4; i++) {
            const x = this.offsetX + (-archSpan / 2 + i * archSpan / 4) * this.scale;
            const height = (archRise * 0.8) * this.scale * this.animationProgress;
            
            ctx.beginPath();
            ctx.moveTo(x, groundY);
            ctx.lineTo(x, groundY - height);
            ctx.stroke();
            
            if (i > 0) {
                const prevX = this.offsetX + (-archSpan / 2 + (i - 1) * archSpan / 4) * this.scale;
                for (let j = 1; j <= 3; j++) {
                    const yPos = groundY - height * j / 3;
                    ctx.beginPath();
                    ctx.moveTo(prevX, yPos);
                    ctx.lineTo(x, yPos);
                    ctx.stroke();
                }
            }
        }
    }

    drawHoistingRope(beamStart, beamEnd, progress) {
        const ctx = this.ctx;
        const midX = (beamStart.x + beamEnd.x) / 2;
        const midY = (beamStart.y + beamEnd.y) / 2;
        
        const topY = this.canvas.height * 0.1 + progress * 50;
        const canvasMid = this.toCanvasPoint({ x: 0, y: 0 }).x;
        
        ctx.strokeStyle = 'rgba(100, 80, 60, 0.7)';
        ctx.lineWidth = 2;
        
        ctx.beginPath();
        ctx.moveTo(canvasMid, topY);
        ctx.lineTo(midX, midY - 10);
        ctx.stroke();
        
        const leftEnd = this.toCanvasPoint(beamStart);
        const rightEnd = this.toCanvasPoint(beamEnd);
        
        ctx.beginPath();
        ctx.moveTo(midX, midY - 10);
        ctx.lineTo(leftEnd.x, leftEnd.y);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(midX, midY - 10);
        ctx.lineTo(rightEnd.x, rightEnd.y);
        ctx.stroke();
        
        ctx.fillStyle = '#8B7355';
        ctx.beginPath();
        ctx.arc(canvasMid, topY, 8, 0, Math.PI * 2);
        ctx.fill();
    }

    drawBuildAnimation() {
        if (!this.physics) return;
        
        this.drawBackground();
        this.drawAbutments();
        this.drawScaffolding();
        
        if (this.showOriginalOutline) {
            this.drawOriginalOutline();
        }
        
        const beamsToShow = Math.floor(this.physics.beams.length * this.animationProgress);
        const currentBeamProgress = (this.physics.beams.length * this.animationProgress) % 1;
        
        const maxStress = Math.max(...this.physics.beams.map(b => b.stress));
        
        const leftHalf = [];
        const rightHalf = [];
        
        this.physics.beams.forEach((beam, index) => {
            if (index < this.physics.beams.length / 2) {
                leftHalf.push(beam);
            } else {
                rightHalf.push(beam);
            }
        });
        
        const buildOrder = [];
        for (let i = 0; i < Math.max(leftHalf.length, rightHalf.length); i++) {
            if (leftHalf[i]) buildOrder.push(leftHalf[i]);
            if (rightHalf[rightHalf.length - 1 - i]) buildOrder.push(rightHalf[rightHalf.length - 1 - i]);
        }
        
        const displayBeams = buildOrder.slice(0, beamsToShow).map(beam => {
            if (this.showDeformation && this.physics.joints) {
                const leftJoint = this.physics.joints[beam.index];
                const rightJoint = this.physics.joints[beam.index + 1];
                return {
                    ...beam,
                    displacedStart: {
                        x: beam.originalStart.x + (leftJoint?.displacement.x || 0),
                        y: beam.originalStart.y + (leftJoint?.displacement.y || 0)
                    },
                    displacedEnd: {
                        x: beam.originalEnd.x + (rightJoint?.displacement.x || 0),
                        y: beam.originalEnd.y + (rightJoint?.displacement.y || 0)
                    }
                };
            }
            return beam;
        });
        
        for (let i = 0; i < displayBeams.length; i++) {
            this.drawBeam(displayBeams[i], 1, maxStress);
        }
        
        if (beamsToShow < buildOrder.length && currentBeamProgress > 0) {
            const currentBeam = buildOrder[beamsToShow];
            const easedProgress = this.easeInOutQuad(currentBeamProgress);
            
            const startProgress = 1 - easedProgress;
            const heightOffset = 8 * Math.sin(easedProgress * Math.PI);
            
            const animStart = {
                x: currentBeam.start.x + (currentBeam.end.x - currentBeam.start.x) * startProgress,
                y: currentBeam.start.y + (currentBeam.end.y - currentBeam.start.y) * startProgress + heightOffset
            };
            
            const animEnd = {
                x: currentBeam.end.x,
                y: currentBeam.end.y
            };
            
            const canvasAnimStart = this.toCanvasPoint(animStart);
            const canvasAnimEnd = this.toCanvasPoint(animEnd);
            this.drawHoistingRope(animStart, animEnd, easedProgress);
            
            this.drawBeam({
                ...currentBeam,
                start: animStart,
                end: animEnd
            }, easedProgress, maxStress);
            
            if (currentBeamProgress > 0.9 && this.particles.length < 20) {
                const midPoint = this.toCanvasPoint({
                    x: (animStart.x + animEnd.x) / 2,
                    y: (animStart.y + animEnd.y) / 2
                });
                this.spawnDustParticle(midPoint.x, midPoint.y);
            }
        }
        
        this.updateParticles();
        this.drawParticles();
        
        if (this.animationProgress > 0.8) {
            const deckAlpha = (this.animationProgress - 0.8) / 0.2;
            this.ctx.globalAlpha = deckAlpha;
            this.drawDeck();
            this.ctx.globalAlpha = 1;
        }
        
        if (this.animationProgress >= 0.5) {
            const jointAlpha = (this.animationProgress - 0.5) / 0.5;
            this.ctx.globalAlpha = jointAlpha;
            this.drawJoints();
            this.ctx.globalAlpha = 1;
        }
        
        if (this.animationProgress >= 0.9) {
            const extraAlpha = (this.animationProgress - 0.9) / 0.1;
            this.ctx.globalAlpha = extraAlpha;
            this.drawDisplacedOutline();
            this.drawOverturningIndicator();
            this.drawGapIndicator();
            this.ctx.globalAlpha = 1;
        }
        
        this.drawProgressBar();
    }
    
    easeInOutQuad(t) {
        return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }
    
    drawProgressBar() {
        const ctx = this.ctx;
        const barWidth = 200;
        const barHeight = 10;
        const x = this.canvas.width / 2 - barWidth / 2;
        const y = 30;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 5);
        ctx.fill();
        
        const gradient = ctx.createLinearGradient(x, y, x + barWidth, y);
        gradient.addColorStop(0, '#f4d03f');
        gradient.addColorStop(1, '#e67e22');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth * this.animationProgress, barHeight, 5);
        ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.font = '12px Microsoft YaHei';
        ctx.textAlign = 'center';
        ctx.fillText(`搭建进度: ${Math.round(this.animationProgress * 100)}%`, this.canvas.width / 2, y + 25);
    }
    
    drawComplete() {
        if (!this.physics) return;
        
        this.drawBackground();
        this.drawAbutments();
        
        if (this.showOriginalOutline) {
            this.drawOriginalOutline();
        }
        
        this.drawDisplacedOutline();
        
        const maxStress = Math.max(...this.physics.beams.map(b => b.stress));
        
        const displayBeams = this.physics.beams.map(beam => {
            if (this.showDeformation && this.physics.joints) {
                const leftJoint = this.physics.joints[beam.index];
                const rightJoint = this.physics.joints[beam.index + 1];
                return {
                    ...beam,
                    displacedStart: {
                        x: beam.originalStart.x + (leftJoint?.displacement.x || 0),
                        y: beam.originalStart.y + (leftJoint?.displacement.y || 0)
                    },
                    displacedEnd: {
                        x: beam.originalEnd.x + (rightJoint?.displacement.x || 0),
                        y: beam.originalEnd.y + (rightJoint?.displacement.y || 0)
                    }
                };
            }
            return beam;
        });
        
        displayBeams.forEach(beam => {
            this.drawBeam(beam, 1, maxStress);
        });
        
        this.drawDeck();
        this.drawJoints();
        
        if (this.showDisplacementVectors) {
            this.drawDisplacementVectors();
        }
        
        this.drawOverturningIndicator();
        this.drawGapIndicator();
        this.drawStressLegend();
    }
    
    drawStressLegend() {
        const ctx = this.ctx;
        const legendX = 20;
        const legendY = this.canvas.height - 60;
        const legendWidth = 150;
        const legendHeight = 20;
        
        const gradient = ctx.createLinearGradient(legendX, legendY, legendX + legendWidth, legendY);
        gradient.addColorStop(0, '#2ecc71');
        gradient.addColorStop(0.33, '#f1c40f');
        gradient.addColorStop(0.66, '#e67e22');
        gradient.addColorStop(1, '#e74c3c');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(legendX, legendY, legendWidth, legendHeight, 5);
        ctx.fill();
        
        ctx.fillStyle = '#333';
        ctx.font = '11px Microsoft YaHei';
        ctx.textAlign = 'left';
        ctx.fillText('低应力', legendX, legendY - 5);
        ctx.textAlign = 'right';
        ctx.fillText('高应力', legendX + legendWidth, legendY - 5);
    }
    
    startAnimation() {
        if (this.isAnimating && !this.isPaused) return;
        
        if (this.isPaused) {
            this.isPaused = false;
        } else {
            this.animationProgress = 0;
        }
        
        this.isAnimating = true;
        this.animate();
    }
    
    pauseAnimation() {
        this.isPaused = true;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
    
    resetAnimation() {
        this.isAnimating = false;
        this.isPaused = false;
        this.animationProgress = 0;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.drawComplete();
    }
    
    animate() {
        if (!this.isAnimating || this.isPaused) return;
        
        this.animationProgress += this.animationSpeed;
        
        if (this.animationProgress >= 1) {
            this.animationProgress = 1;
            this.isAnimating = false;
            this.drawComplete();
            return;
        }
        
        this.drawBuildAnimation();
        this.animationId = requestAnimationFrame(() => this.animate());
    }
    
    render() {
        if (this.isAnimating) {
            this.drawBuildAnimation();
        } else {
            this.drawComplete();
        }
    }
}
