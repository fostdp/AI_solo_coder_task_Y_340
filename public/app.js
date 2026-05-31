class BridgeApp {
    constructor() {
        this.canvas = document.getElementById('bridgeCanvas');
        this.physics = new BridgePhysics();
        this.renderer = new BridgeRenderer(this.canvas);
        
        this.bridgeId = null;
        this.currentParams = {
            archSpan: 20,
            beamCount: 12,
            archRise: 5,
            jointGap: 0,
            asymmetricLoad: 0
        };
        
        this.charts = {
            capacity: null,
            stability: null,
            stress: null
        };
        
        this.templates = [];
        this.init();
    }
    
    async init() {
        this.physics.updateParams(this.currentParams);
        this.renderer.setPhysics(this.physics);
        this.renderer.render();
        
        this.updateAnalysisResults();
        this.bindEvents();
        
        await this.loadTemplates();
    }
    
    bindEvents() {
        document.getElementById('archSpan').addEventListener('input', (e) => {
            this.currentParams.archSpan = parseFloat(e.target.value);
            document.getElementById('spanValue').textContent = e.target.value;
            this.updateBridge();
        });
        
        document.getElementById('beamCount').addEventListener('input', (e) => {
            this.currentParams.beamCount = parseInt(e.target.value);
            document.getElementById('beamValue').textContent = e.target.value;
            this.updateBridge();
        });
        
        document.getElementById('archRise').addEventListener('input', (e) => {
            this.currentParams.archRise = parseFloat(e.target.value);
            document.getElementById('riseValue').textContent = e.target.value;
            this.updateBridge();
        });
        
        document.getElementById('jointGap').addEventListener('input', (e) => {
            this.currentParams.jointGap = parseFloat(e.target.value) / 1000;
            document.getElementById('gapValue').textContent = e.target.value;
            this.updateBridge();
        });
        
        document.getElementById('asymmetricLoad').addEventListener('input', (e) => {
            this.currentParams.asymmetricLoad = parseFloat(e.target.value);
            document.getElementById('asymValue').textContent = e.target.value;
            this.updateBridge();
        });
        
        document.getElementById('showDeformation').addEventListener('change', (e) => {
            this.renderer.showDeformation = e.target.checked;
            this.renderer.render();
        });
        
        document.getElementById('showOriginalOutline').addEventListener('change', (e) => {
            this.renderer.showOriginalOutline = e.target.checked;
            this.renderer.render();
        });
        
        document.getElementById('showDisplacementVectors').addEventListener('change', (e) => {
            this.renderer.showDisplacementVectors = e.target.checked;
            this.renderer.render();
        });
        
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startAnimation();
        });
        
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.resetAnimation();
        });
        
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.pauseAnimation();
        });
        
        document.getElementById('saveBtn').addEventListener('click', () => {
            this.saveBridgeParams();
        });
        
        document.getElementById('snapshotBtn').addEventListener('click', () => {
            this.saveSnapshot();
        });
        
        document.getElementById('loadHistoryBtn').addEventListener('click', () => {
            this.loadHistory();
        });
        
        document.getElementById('bridgeTemplate').addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadTemplate(e.target.value);
            }
        });
        
        document.getElementById('capacityCurveBtn').addEventListener('click', () => {
            this.generateCapacityCurve();
        });
        
        document.getElementById('stabilityCurveBtn').addEventListener('click', () => {
            this.generateStabilityCurve();
        });
        
        document.getElementById('optimalDesignBtn').addEventListener('click', () => {
            this.generateOptimalDesign();
        });
        
        document.getElementById('compareBtn').addEventListener('click', () => {
            this.compareBridges();
        });
    }
    
    updateBridge() {
        this.physics.updateParams(this.currentParams);
        this.renderer.setPhysics(this.physics);
        this.renderer.resetAnimation();
        this.updateAnalysisResults();
    }
    
    updateAnalysisResults() {
        const results = this.physics.getAnalysisResults();
        
        document.getElementById('loadCapacity').textContent = `${results.loadCapacity} kN`;
        document.getElementById('maxDeformation').textContent = `${results.maxDeformation} cm`;
        document.getElementById('safetyFactor').textContent = results.safetyFactor;
        document.getElementById('frictionStability').textContent = `${results.frictionStability} %`;
        document.getElementById('overturningSafety').textContent = results.overturningSafetyFactor;
        document.getElementById('shearForce').textContent = `${results.shearForce} kN`;
        
        this.updateValueColor('loadCapacity', parseFloat(results.loadCapacity), 200, 500);
        this.updateValueColor('safetyFactor', parseFloat(results.safetyFactor), 1.5, 3);
        this.updateValueColor('frictionStability', parseFloat(results.frictionStability), 50, 80);
        this.updateValueColor('overturningSafety', parseFloat(results.overturningSafetyFactor), 1.5, 2);
        
        this.updateGapWarning(results);
        this.updateOverturningWarning(results);
    }
    
    updateValueColor(elementId, value, minGood, maxGood) {
        const element = document.getElementById(elementId);
        if (value >= maxGood) {
            element.style.color = '#2ecc71';
        } else if (value >= minGood) {
            element.style.color = '#f1c40f';
        } else {
            element.style.color = '#e74c3c';
        }
    }
    
    updateGapWarning(results) {
        const gapSlider = document.getElementById('jointGap');
        const gap = parseFloat(results.jointGap);
        
        if (gap > 0.015) {
            gapSlider.style.accentColor = '#e74c3c';
        } else if (gap > 0.005) {
            gapSlider.style.accentColor = '#f1c40f';
        } else {
            gapSlider.style.accentColor = '#f4d03f';
        }
    }
    
    updateOverturningWarning(results) {
        const asymSlider = document.getElementById('asymmetricLoad');
        const safety = parseFloat(results.overturningSafetyFactor);
        
        if (safety < 1.5) {
            asymSlider.style.accentColor = '#e74c3c';
        } else if (safety < 2) {
            asymSlider.style.accentColor = '#f1c40f';
        } else {
            asymSlider.style.accentColor = '#f4d03f';
        }
    }
    
    startAnimation() {
        document.getElementById('startBtn').style.display = 'none';
        document.getElementById('pauseBtn').style.display = 'inline-block';
        this.renderer.startAnimation();
    }
    
    pauseAnimation() {
        document.getElementById('startBtn').style.display = 'inline-block';
        document.getElementById('pauseBtn').style.display = 'none';
        document.getElementById('startBtn').textContent = '▶ 继续';
        this.renderer.pauseAnimation();
    }
    
    resetAnimation() {
        document.getElementById('startBtn').style.display = 'inline-block';
        document.getElementById('pauseBtn').style.display = 'none';
        document.getElementById('startBtn').textContent = '▶ 开始搭建';
        this.renderer.resetAnimation();
    }
    
    async saveBridgeParams() {
        try {
            const response = await fetch('/api/bridge', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    archSpan: this.currentParams.archSpan,
                    beamCount: this.currentParams.beamCount,
                    archRise: this.currentParams.archRise,
                    jointGap: this.currentParams.jointGap,
                    asymmetricLoad: this.currentParams.asymmetricLoad
                })
            });
            
            const data = await response.json();
            this.bridgeId = data.id;
            this.showNotification('桥型参数已保存！包含节点间隙和偏载数据', 'success');
        } catch (error) {
            this.showNotification('保存失败：' + error.message, 'error');
        }
    }
    
    async saveSnapshot() {
        try {
            if (!this.bridgeId) {
                await this.saveBridgeParams();
            }
            
            const snapshotData = this.physics.getSnapshotData();
            const results = this.physics.getAnalysisResults();
            
            const response = await fetch('/api/snapshot', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    bridgeId: this.bridgeId,
                    loadCapacity: parseFloat(results.loadCapacity),
                    maxDeformation: parseFloat(results.maxDeformation),
                    stressDistribution: results.beamStresses,
                    snapshotData: snapshotData
                })
            });
            
            await response.json();
            
            const jointCount = snapshotData.joints ? snapshotData.joints.length : 0;
            const beamCount = snapshotData.beams ? snapshotData.beams.length : 0;
            this.showNotification(`结构快照已保存！包含 ${jointCount} 个节点位移和 ${beamCount} 根梁的变形数据`, 'success');
        } catch (error) {
            this.showNotification('保存失败：' + error.message, 'error');
        }
    }
    
    async loadHistory() {
        try {
            const response = await fetch('/api/bridges');
            const bridges = await response.json();
            
            const historyPanel = document.getElementById('historyPanel');
            const historyList = document.getElementById('historyList');
            
            historyPanel.style.display = 'block';
            historyList.innerHTML = '';
            
            if (bridges.length === 0) {
                historyList.innerHTML = '<p style="color: #888; text-align: center; padding: 20px;">暂无历史记录</p>';
                return;
            }
            
            bridges.forEach(bridge => {
                const item = document.createElement('div');
                item.className = 'history-item';
                
                let extraInfo = '';
                if (bridge.joint_gap !== undefined && bridge.joint_gap > 0) {
                    extraInfo += ` | 间隙: ${(bridge.joint_gap * 1000).toFixed(1)}mm`;
                }
                if (bridge.asymmetric_load !== undefined && Math.abs(bridge.asymmetric_load) > 0.01) {
                    extraInfo += ` | 偏载: ${bridge.asymmetric_load.toFixed(2)}`;
                }
                
                item.innerHTML = `
                    <div class="title">桥型 #${bridge.id}</div>
                    <div class="meta">拱跨: ${bridge.arch_span}m | 梁数: ${bridge.beam_count} | 拱高: ${bridge.arch_rise}m${extraInfo}</div>
                    <div class="meta">创建时间: ${new Date(bridge.created_at).toLocaleString('zh-CN')}</div>
                `;
                item.addEventListener('click', () => this.loadBridge(bridge));
                historyList.appendChild(item);
            });
        } catch (error) {
            this.showNotification('加载历史失败：' + error.message, 'error');
        }
    }
    
    loadBridge(bridge) {
        this.bridgeId = bridge.id;
        this.currentParams = {
            archSpan: bridge.arch_span,
            beamCount: bridge.beam_count,
            archRise: bridge.arch_rise,
            jointGap: bridge.joint_gap || 0,
            asymmetricLoad: bridge.asymmetric_load || 0
        };
        
        document.getElementById('archSpan').value = bridge.arch_span;
        document.getElementById('spanValue').textContent = bridge.arch_span;
        document.getElementById('beamCount').value = bridge.beam_count;
        document.getElementById('beamValue').textContent = bridge.beam_count;
        document.getElementById('archRise').value = bridge.arch_rise;
        document.getElementById('riseValue').textContent = bridge.arch_rise;
        document.getElementById('jointGap').value = (bridge.joint_gap || 0) * 1000;
        document.getElementById('gapValue').textContent = ((bridge.joint_gap || 0) * 1000).toFixed(1);
        document.getElementById('asymmetricLoad').value = bridge.asymmetric_load || 0;
        document.getElementById('asymValue').textContent = (bridge.asymmetric_load || 0).toFixed(2);
        
        this.updateBridge();
        this.showNotification('已加载桥型 #' + bridge.id, 'success');
    }
    
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 25px;
            border-radius: 8px;
            color: white;
            font-weight: 600;
            z-index: 1000;
            animation: slideIn 0.3s ease;
            box-shadow: 0 4px 15px rgba(0,0,0,0.3);
            max-width: 400px;
        `;
        
        const colors = {
            success: 'linear-gradient(135deg, #2ecc71, #27ae60)',
            error: 'linear-gradient(135deg, #e74c3c, #c0392b)',
            info: 'linear-gradient(135deg, #3498db, #2980b9)'
        };
        
        notification.style.background = colors[type] || colors.info;
        notification.textContent = message;
        
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOut {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }

    showModal(message, progress = 0) {
        const modal = document.getElementById('analysisModal');
        document.getElementById('modalMessage').textContent = message;
        document.getElementById('modalProgress').style.width = progress + '%';
        modal.classList.add('active');
    }

    hideModal() {
        const modal = document.getElementById('analysisModal');
        modal.classList.remove('active');
    }

    async loadTemplates() {
        try {
            const response = await fetch('/api/bridges/templates');
            const data = await response.json();
            this.templates = data.templates;
            
            const select = document.getElementById('bridgeTemplate');
            this.templates.forEach(template => {
                const option = document.createElement('option');
                option.value = template.name;
                option.textContent = `${template.name} - ${template.dynasty} - ${template.archSpan}m跨`;
                select.appendChild(option);
            });
        } catch (error) {
            console.error('加载模板失败:', error);
        }
    }

    async loadTemplate(templateName) {
        try {
            const response = await fetch(`/api/bridges/templates/${encodeURIComponent(templateName)}`);
            const data = await response.json();
            
            const template = data.template;
            this.currentParams = {
                archSpan: template.archSpan,
                beamCount: template.beamCount,
                archRise: template.archRise,
                jointGap: 0,
                asymmetricLoad: 0
            };
            
            document.getElementById('archSpan').value = template.archSpan;
            document.getElementById('spanValue').textContent = template.archSpan;
            document.getElementById('beamCount').value = template.beamCount;
            document.getElementById('beamValue').textContent = template.beamCount;
            document.getElementById('archRise').value = template.archRise;
            document.getElementById('riseValue').textContent = template.archRise;
            document.getElementById('jointGap').value = 0;
            document.getElementById('gapValue').textContent = '0';
            document.getElementById('asymmetricLoad').value = 0;
            document.getElementById('asymValue').textContent = '0';
            
            this.updateBridge();
            this.showNotification(`已加载古桥模板: ${template.name} - ${template.description}`, 'info');
        } catch (error) {
            this.showNotification('加载模板失败：' + error.message, 'error');
        }
    }

    async generateCapacityCurve() {
        try {
            this.showModal('正在计算间隙-承载力曲线...', 10);
            
            const response = await fetch('/api/analysis/capacity_curve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    archSpan: this.currentParams.archSpan,
                    beamCount: this.currentParams.beamCount,
                    archRise: this.currentParams.archRise,
                    minGap: 0,
                    maxGap: 0.03,
                    gapSteps: 30
                })
            });
            
            this.showModal('分析完成，正在生成图表...', 80);
            
            const data = await response.json();
            this.showCharts();
            this.drawCapacityChart(data);
            this.drawStressChart();
            
            document.getElementById('capacitySummary').innerHTML = `
                <p><strong>无间隙承载力:</strong> ${data.summary.capacityAtZero.toFixed(1)} kN</p>
                <p><strong>30mm间隙承载力:</strong> ${data.summary.capacityAtMax.toFixed(1)} kN</p>
                <p><strong>承载力下降:</strong> ${data.summary.capacityDrop}</p>
                <p><strong>临界间隙:</strong> ${data.summary.criticalGapMm} mm (安全系数<2.0)</p>
            `;
            
            this.hideModal();
            this.showNotification('承载力曲线分析完成！', 'success');
        } catch (error) {
            this.hideModal();
            this.showNotification('分析失败：' + error.message, 'error');
        }
    }

    async generateStabilityCurve() {
        try {
            this.showModal('正在计算偏载-倾覆稳定曲线...', 10);
            
            const response = await fetch('/api/analysis/stability_curve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    archSpan: this.currentParams.archSpan,
                    beamCount: this.currentParams.beamCount,
                    archRise: this.currentParams.archRise,
                    jointGap: this.currentParams.jointGap,
                    minAsym: 0,
                    maxAsym: 1.0,
                    asymSteps: 20
                })
            });
            
            this.showModal('分析完成，正在生成图表...', 80);
            
            const data = await response.json();
            this.showCharts();
            this.drawStabilityChart(data);
            
            document.getElementById('stabilitySummary').innerHTML = `
                <p><strong>无偏载安全系数:</strong> ${data.summary.safetyAtZero.toFixed(2)}</p>
                <p><strong>100%偏载安全系数:</strong> ${data.summary.safetyAtMax.toFixed(2)}</p>
                <p><strong>临界偏载系数:</strong> ${data.summary.criticalLoad.toFixed(2)} (安全系数<1.5)</p>
                <p><strong>最大水平剪力:</strong> ${data.summary.maxShearForce} kN</p>
            `;
            
            this.hideModal();
            this.showNotification('稳定曲线分析完成！', 'success');
        } catch (error) {
            this.hideModal();
            this.showNotification('分析失败：' + error.message, 'error');
        }
    }

    async generateOptimalDesign() {
        try {
            this.showModal('正在计算优化设计方案...', 20);
            
            const response = await fetch('/api/analysis/optimal_design', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    archSpan: this.currentParams.archSpan,
                    beamCount: this.currentParams.beamCount,
                    archRise: this.currentParams.archRise,
                    maxGap: Math.max(this.currentParams.jointGap, 0.01)
                })
            });
            
            const data = await response.json();
            this.showCharts();
            this.drawOptimalDesignList(data);
            
            this.hideModal();
            this.showNotification('优化设计方案已生成！', 'success');
        } catch (error) {
            this.hideModal();
            this.showNotification('优化失败：' + error.message, 'error');
        }
    }

    async compareBridges() {
        try {
            const response = await fetch('/api/analysis/compare?bridgeIds=1,2,3');
            const data = await response.json();
            
            let compareHtml = '<div style="padding: 15px; background: rgba(0,0,0,0.2); border-radius: 8px; margin-bottom: 10px;">';
            compareHtml += '<h4 style="color: #f4d03f; margin-bottom: 10px;">古桥参数对比</h4>';
            compareHtml += '<table style="width:100%; font-size: 0.85em; border-collapse: collapse;">';
            compareHtml += '<tr><th style="text-align:left; padding: 8px; border-bottom: 1px solid #333;">名称</th><th style="text-align:left; padding: 8px; border-bottom: 1px solid #333;">跨径(m)</th><th style="text-align:left; padding: 8px; border-bottom: 1px solid #333;">梁数</th><th style="text-align:left; padding: 8px; border-bottom: 1px solid #333;">承载力(kN)</th><th style="text-align:left; padding: 8px; border-bottom: 1px solid #333;">安全系数</th></tr>';
            
            data.comparisons.forEach(c => {
                compareHtml += `<tr><td style="padding: 8px; border-bottom: 1px solid #222;">${c.name || '桥型#' + c.bridgeId}</td><td style="padding: 8px; border-bottom: 1px solid #222;">${c.params.archSpan}</td><td style="padding: 8px; border-bottom: 1px solid #222;">${c.params.beamCount}</td><td style="padding: 8px; border-bottom: 1px solid #222;">${c.analysis.loadCapacity}</td><td style="padding: 8px; border-bottom: 1px solid #222;">${c.analysis.safetyFactor}</td></tr>`;
            });
            
            compareHtml += '</table></div>';
            
            const optimalList = document.getElementById('optimalDesignList');
            optimalList.innerHTML = compareHtml + optimalList.innerHTML;
            
            this.showCharts();
            this.showNotification('古桥对比分析完成！', 'success');
        } catch (error) {
            this.showNotification('对比失败：' + error.message, 'error');
        }
    }

    showCharts() {
        document.getElementById('chartsSection').style.display = 'block';
        setTimeout(() => {
            if (this.charts.capacity) this.charts.capacity.resize();
            if (this.charts.stability) this.charts.stability.resize();
            if (this.charts.stress) this.charts.stress.resize();
        }, 100);
    }

    drawCapacityChart(data) {
        const ctx = document.getElementById('capacityChart').getContext('2d');
        
        if (this.charts.capacity) {
            this.charts.capacity.destroy();
        }
        
        this.charts.capacity = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.curve.map(d => d.gapMm),
                datasets: [
                    {
                        label: '承载力 (kN)',
                        data: data.curve.map(d => d.loadCapacity),
                        borderColor: '#f4d03f',
                        backgroundColor: 'rgba(244, 208, 63, 0.1)',
                        fill: true,
                        tension: 0.4,
                        yAxisID: 'y'
                    },
                    {
                        label: '安全系数',
                        data: data.curve.map(d => d.safetyFactor),
                        borderColor: '#3498db',
                        backgroundColor: 'transparent',
                        borderDash: [5, 5],
                        tension: 0.4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                scales: {
                    x: {
                        title: { display: true, text: '节点间隙 (mm)', color: '#aaa' },
                        ticks: { color: '#888' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: '承载力 (kN)', color: '#f4d03f' },
                        ticks: { color: '#888' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: { display: true, text: '安全系数', color: '#3498db' },
                        ticks: { color: '#888' },
                        grid: { drawOnChartArea: false }
                    }
                },
                plugins: {
                    legend: { labels: { color: '#aaa' } }
                }
            }
        });
    }

    drawStabilityChart(data) {
        const ctx = document.getElementById('stabilityChart').getContext('2d');
        
        if (this.charts.stability) {
            this.charts.stability.destroy();
        }
        
        this.charts.stability = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.curve.map(d => d.asymmetricLoad.toFixed(2)),
                datasets: [
                    {
                        label: '倾覆安全系数',
                        data: data.curve.map(d => d.overturningSafetyFactor),
                        borderColor: '#e74c3c',
                        backgroundColor: 'rgba(231, 76, 60, 0.1)',
                        fill: true,
                        tension: 0.4
                    },
                    {
                        label: '水平剪力 (kN)',
                        data: data.curve.map(d => Math.abs(d.shearForce)),
                        borderColor: '#9b59b6',
                        backgroundColor: 'transparent',
                        borderDash: [5, 5],
                        tension: 0.4,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                scales: {
                    x: {
                        title: { display: true, text: '不对称加载系数', color: '#aaa' },
                        ticks: { color: '#888' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: '倾覆安全系数', color: '#e74c3c' },
                        ticks: { color: '#888' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: { display: true, text: '水平剪力 (kN)', color: '#9b59b6' },
                        ticks: { color: '#888' },
                        grid: { drawOnChartArea: false }
                    }
                },
                plugins: {
                    legend: { labels: { color: '#aaa' } }
                }
            }
        });
    }

    drawStressChart() {
        const results = this.physics.getAnalysisResults();
        const ctx = document.getElementById('stressChart').getContext('2d');
        
        if (this.charts.stress) {
            this.charts.stress.destroy();
        }
        
        const beamLabels = results.beamStresses.map((_, i) => `梁${i + 1}`);
        const stressData = results.beamStresses.map(b => parseFloat(b.stress));
        const gapEffects = results.beamStresses.map(b => parseFloat(b.gapEffect));
        
        this.charts.stress = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: beamLabels,
                datasets: [
                    {
                        label: '应力 (MPa)',
                        data: stressData,
                        backgroundColor: stressData.map(s => s > 8 ? '#e74c3c' : s > 5 ? '#f39c12' : '#2ecc71'),
                        borderRadius: 4
                    },
                    {
                        label: '间隙影响系数',
                        data: gapEffects,
                        type: 'line',
                        borderColor: '#3498db',
                        backgroundColor: 'transparent',
                        yAxisID: 'y1',
                        tension: 0.3
                    }
                ]
            },
            options: {
                responsive: true,
                scales: {
                    x: {
                        ticks: { color: '#888', font: { size: 10 } },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: '应力 (MPa)', color: '#e74c3c' },
                        ticks: { color: '#888' },
                        grid: { color: 'rgba(255,255,255,0.05)' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        min: 0, max: 1,
                        title: { display: true, text: '间隙影响系数', color: '#3498db' },
                        ticks: { color: '#888' },
                        grid: { drawOnChartArea: false }
                    }
                },
                plugins: {
                    legend: { labels: { color: '#aaa', font: { size: 11 } } }
                }
            }
        });
    }

    drawOptimalDesignList(data) {
        const container = document.getElementById('optimalDesignList');
        
        let html = '';
        data.designs.forEach((design, index) => {
            const isRecommended = index === 0;
            html += `
                <div class="design-item ${isRecommended ? 'recommended' : ''}">
                    <div class="design-title">
                        <span>方案 ${index + 1} ${isRecommended ? '<span class="badge badge-recommended">推荐</span>' : ''}</span>
                        <span style="color: #2ecc71;">得分: ${design.score}</span>
                    </div>
                    <div class="design-params">
                        <span>梁数: <strong>${design.beamCount}</strong></span>
                        <span>拱高: <strong>${design.archRise}m</strong></span>
                        <span>承载力: <strong>${design.loadCapacity.toFixed(0)}kN</strong></span>
                        <span>安全系数: <strong>${design.safetyFactor.toFixed(2)}</strong></span>
                        <span>变形: <strong>${design.maxDeformation.toFixed(2)}cm</strong></span>
                        <span><button onclick="window.app.applyDesign(${design.beamCount}, ${design.archRise})" class="btn btn-sm" style="padding: 4px 8px; font-size: 0.75em; margin-top: 5px;">应用</button></span>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }

    applyDesign(beamCount, archRise) {
        this.currentParams.beamCount = beamCount;
        this.currentParams.archRise = archRise;
        
        document.getElementById('beamCount').value = beamCount;
        document.getElementById('beamValue').textContent = beamCount;
        document.getElementById('archRise').value = archRise;
        document.getElementById('riseValue').textContent = archRise;
        
        this.updateBridge();
        this.showNotification(`已应用优化方案：梁数${beamCount}，拱高${archRise}m`, 'success');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new BridgeApp();
});
