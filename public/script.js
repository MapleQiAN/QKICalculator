// 全局变量
let chart = null;
let chartType = 'line';
let records = [];
let editingRecordId = null; // 当前正在编辑的记录ID
let showDataLabels = true; // 是否显示数据标签

// 定义参考线插件
const referenceLinePlugin = {
    id: 'referenceLine',
    afterDraw: (chart) => {
        try {
            const ctx = chart.ctx;
            const yScale = chart.scales.y;
            const xScale = chart.scales.x;
            
            if (!yScale || !xScale) return;
            
            // 绘制分界线（y=1）- 使用蓝色粗实线
            const yPos = yScale.getPixelForValue(1);
            
            if (isNaN(yPos) || yPos < yScale.top || yPos > yScale.bottom) return;
            
            ctx.save();
            // 使用 Nord 蓝色绘制分界线 - 加粗虚线
            ctx.strokeStyle = '#81A1C1'; // Nord 蓝色 (nord9)
            ctx.lineWidth = 4; // 加粗到4
            ctx.setLineDash([8, 4]); // 虚线：8像素实线，4像素空白
            ctx.beginPath();
            ctx.moveTo(xScale.left, yPos);
            ctx.lineTo(xScale.right, yPos);
            ctx.stroke();
            ctx.restore();
            
            // 绘制Y轴上1.0的 Nord 蓝色加粗标签
            ctx.save();
            ctx.fillStyle = '#81A1C1'; // Nord 蓝色 (nord9)
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            // 在Y轴左侧绘制1.0标签
            ctx.fillText('1.0', xScale.left - 10, yPos);
            ctx.restore();
        } catch (error) {
            console.error('绘制分界线错误:', error);
        }
    }
};

// 定义分段颜色插件 - 精确处理跨越1的线段
const segmentColorPlugin = {
    id: 'segmentColor',
    beforeDatasetsDraw: (chart) => {
        // 这个插件会在数据集绘制之前运行，用于绘制分段填充
        // 实际的线段颜色由segment配置处理
    },
    afterDatasetsDraw: (chart) => {
        // 如果需要，可以在这里添加额外的绘制逻辑
    }
};

// 定义数据标签插件 - 在每个数据点旁边显示乾坤指数
const dataLabelPlugin = {
    id: 'dataLabel',
    beforeDraw: (chart) => {
        // 检查是否显示数据标签
        if (!showDataLabels) {
            return;
        }
        
        // 使用 beforeDraw 确保在tooltip之前绘制，这样tooltip会显示在数字标签之上
        try {
            const ctx = chart.ctx;
            const meta = chart.getDatasetMeta(0); // 获取第一个数据集（乾坤指数）
            
            if (!meta || !meta.data || meta.data.length === 0) return;
            
            const chartType = chart.config.type;
            const isBarChart = chartType === 'bar';
            const yScale = chart.scales.y;
            const xScale = chart.scales.x;
            
            // 定义图表绘制区域的左右边界（留出一些边距）
            const chartArea = chart.chartArea;
            const borderPadding = 5; // 标签与边界的间距
            const minX = chartArea.left + borderPadding;
            const maxX = chartArea.right - borderPadding;
            
            ctx.save();
            
            // 遍历每个数据点
            meta.data.forEach((point, index) => {
                if (!point || point.skip) return;
                
                const value = chart.data.datasets[0].data[index];
                if (value === null || value === undefined) return;
                
                // 获取数据点的位置
                const x = point.x;
                const y = point.y;
                
                // 根据值决定背景颜色（>1红色，<=1绿色）
                const bgColor = value > 1 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(16, 185, 129, 0.9)';
                
                // 格式化显示的值
                const labelText = value.toFixed(2);
                
                // 设置字体
                ctx.font = 'bold 12px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                
                // 测量文本宽度
                const textMetrics = ctx.measureText(labelText);
                const textWidth = textMetrics.width;
                const textHeight = 16;
                const labelPadding = 8; // 标签内部padding
                const rectWidth = textWidth + labelPadding * 2;
                const rectHeight = textHeight + labelPadding * 2;
                
                // 计算标签位置（在数据点上方，距离足够远以避免覆盖折线）
                // 不处理上下边界，固定在上方
                const offsetY = isBarChart ? 22 : 30; // 折线图距离更远，避免覆盖
                const labelY = y - offsetY;
                
                // 只检查左右边界
                let finalLabelX = x;
                if (x - rectWidth / 2 < minX) {
                    finalLabelX = minX + rectWidth / 2;
                } else if (x + rectWidth / 2 > maxX) {
                    finalLabelX = maxX - rectWidth / 2;
                }
                
                // 绘制圆角矩形背景（使用更简单的圆角矩形绘制方法）
                const radius = 6;
                ctx.fillStyle = bgColor;
                ctx.beginPath();
                ctx.moveTo(finalLabelX - rectWidth / 2 + radius, labelY - rectHeight / 2);
                ctx.lineTo(finalLabelX + rectWidth / 2 - radius, labelY - rectHeight / 2);
                ctx.quadraticCurveTo(finalLabelX + rectWidth / 2, labelY - rectHeight / 2, finalLabelX + rectWidth / 2, labelY - rectHeight / 2 + radius);
                ctx.lineTo(finalLabelX + rectWidth / 2, labelY + rectHeight / 2 - radius);
                ctx.quadraticCurveTo(finalLabelX + rectWidth / 2, labelY + rectHeight / 2, finalLabelX + rectWidth / 2 - radius, labelY + rectHeight / 2);
                ctx.lineTo(finalLabelX - rectWidth / 2 + radius, labelY + rectHeight / 2);
                ctx.quadraticCurveTo(finalLabelX - rectWidth / 2, labelY + rectHeight / 2, finalLabelX - rectWidth / 2, labelY + rectHeight / 2 - radius);
                ctx.lineTo(finalLabelX - rectWidth / 2, labelY - rectHeight / 2 + radius);
                ctx.quadraticCurveTo(finalLabelX - rectWidth / 2, labelY - rectHeight / 2, finalLabelX - rectWidth / 2 + radius, labelY - rectHeight / 2);
                ctx.closePath();
                ctx.fill();
                
                // 绘制 Nord 最浅色文字
                ctx.fillStyle = '#ECEFF4';
                ctx.fillText(labelText, finalLabelX, labelY);
            });
            
            ctx.restore();
        } catch (error) {
            console.error('绘制数据标签错误:', error);
        }
    }
};

// DOM元素
const recordForm = document.getElementById('recordForm');
const yearInput = document.getElementById('year');
const monthInput = document.getElementById('month');
const incomeInput = document.getElementById('income');
const costInput = document.getElementById('cost');
const previewValue = document.getElementById('previewValue');
const indexPreview = document.getElementById('indexPreview');
const recordsTableBody = document.getElementById('recordsTableBody');
const lineChartBtn = document.getElementById('lineChartBtn');
const barChartBtn = document.getElementById('barChartBtn');
const toast = document.getElementById('toast');
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const monthSelect = document.getElementById('month');
const monthDisplay = document.getElementById('monthDisplay');
const monthDropdown = document.getElementById('monthDropdown');
const monthWrapper = monthDisplay.closest('.custom-select-wrapper');
const exerciseTimesInput = document.getElementById('exerciseTimes');
const sleepHoursInput = document.getElementById('sleepHours');
const healthyDaysInput = document.getElementById('healthyDays');
const weightInput = document.getElementById('weight');
const sickDaysInput = document.getElementById('sickDays');
const previewHealthValue = document.getElementById('previewHealthValue');
const dataLabelToggle = document.getElementById('dataLabelToggle');

// 身高固定为174cm
const FIXED_HEIGHT = 174;

// 健康指数计算函数（与后端保持一致）
function calculateHealthIndex(exerciseTimes, sleepHours, healthyDays, weight, sickDays) {
    // 运动指数（25分）：基于本月总运动次数
    let exerciseScore = 0;
    if (exerciseTimes >= 20) {
        exerciseScore = 25; // 20次及以上：25分
    } else if (exerciseTimes >= 15) {
        exerciseScore = 20; // 15-19次：20分
    } else if (exerciseTimes >= 10) {
        exerciseScore = 15; // 10-14次：15分
    } else if (exerciseTimes >= 5) {
        exerciseScore = 10; // 5-9次：10分
    } else if (exerciseTimes >= 1) {
        exerciseScore = 5; // 1-4次：5分
    } else {
        exerciseScore = 0; // 0次：0分
    }
    
    // 睡眠指数（25分）
    let sleepScore = 0;
    if (sleepHours >= 7 && sleepHours <= 9) {
        sleepScore = 25;
    } else if ((sleepHours >= 6 && sleepHours < 7) || (sleepHours > 9 && sleepHours <= 10)) {
        sleepScore = 20;
    } else if ((sleepHours >= 5 && sleepHours < 6) || (sleepHours > 10 && sleepHours <= 11)) {
        sleepScore = 15;
    } else if (sleepHours < 5) {
        sleepScore = 5;
    } else {
        sleepScore = 10;
    }
    
    // 饮食指数（25分）：健康饮食天数占比
    const daysInMonth = 30;
    const healthyDaysRatio = healthyDays / daysInMonth;
    let dietScore = 0;
    if (healthyDaysRatio >= 0.9) {
        dietScore = 25;
    } else if (healthyDaysRatio >= 0.7) {
        dietScore = 20;
    } else if (healthyDaysRatio >= 0.5) {
        dietScore = 15;
    } else if (healthyDaysRatio >= 0.3) {
        dietScore = 10;
    } else {
        dietScore = 5;
    }
    
    // 身体指标指数（25分）：基于BMI健康范围分级给分
    let bodyScore = 20; // 默认分
    if (weight > 0) {
        // 计算BMI：BMI = 体重(kg) / 身高(m)²
        // 身高固定为174cm = 1.74m
        const heightInMeters = FIXED_HEIGHT / 100;
        const bmi = weight / (heightInMeters * heightInMeters);
        
        // 根据BMI范围分级给分
        if (bmi >= 18.5 && bmi < 24.9) {
            // 正常范围：18.5-24.9
            bodyScore = 25;
        } else if ((bmi >= 17 && bmi < 18.5) || (bmi >= 24.9 && bmi < 27)) {
            // 偏瘦或偏胖：17-18.5 或 24.9-27
            bodyScore = 20;
        } else if ((bmi >= 16 && bmi < 17) || (bmi >= 27 && bmi < 30)) {
            // 较瘦或较胖：16-17 或 27-30
            bodyScore = 15;
        } else if (bmi < 16 || bmi >= 30) {
            // 过瘦或过胖：<16 或 >=30
            bodyScore = 5;
        } else {
            // 其他情况
            bodyScore = 10;
        }
    }
    
    // 基础健康指数
    let baseHealthIndex = exerciseScore + sleepScore + dietScore + bodyScore;
    
    // 生病天数扣分：每生病1天扣5分，最多扣50分
    const sickDeduction = Math.min(sickDays * 5, 50);
    const healthIndex = Math.max(0, baseHealthIndex - sickDeduction);
    
    return Math.round(healthIndex * 100) / 100;
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    // 注册插件
    if (typeof Chart !== 'undefined' && Chart.register) {
        Chart.register(referenceLinePlugin);
        Chart.register(segmentColorPlugin);
        Chart.register(dataLabelPlugin);
    }
    
    // 初始化主题
    initTheme();
    
    // 初始化数据标签开关状态
    const savedDataLabelState = localStorage.getItem('showDataLabels');
    if (savedDataLabelState !== null) {
        showDataLabels = savedDataLabelState === 'true';
    }
    if (dataLabelToggle) {
        dataLabelToggle.checked = showDataLabels;
    }
    
    // 设置当前年份为默认值
    const currentYear = new Date().getFullYear();
    yearInput.value = currentYear;
    
    // 加载数据
    loadRecords();
    
    // 绑定事件
    recordForm.addEventListener('submit', handleSubmit);
    incomeInput.addEventListener('input', updatePreview);
    costInput.addEventListener('input', updatePreview);
    exerciseTimesInput.addEventListener('input', updatePreview);
    sleepHoursInput.addEventListener('input', updatePreview);
    healthyDaysInput.addEventListener('input', updatePreview);
    weightInput.addEventListener('input', updatePreview);
    sickDaysInput.addEventListener('input', updatePreview);
    lineChartBtn.addEventListener('click', () => switchChartType('line'));
    barChartBtn.addEventListener('click', () => switchChartType('bar'));
    themeToggle.addEventListener('click', toggleTheme);
    if (dataLabelToggle) {
        dataLabelToggle.addEventListener('change', (e) => {
            showDataLabels = e.target.checked;
            localStorage.setItem('showDataLabels', showDataLabels);
            updateChart();
        });
    }
    
    // 初始化自定义下拉选择器
    initCustomSelect();
});

// 加载记录
async function loadRecords() {
    try {
        const response = await fetch('/api/records');
        if (!response.ok) {
            throw new Error(`HTTP错误: ${response.status}`);
        }
        const data = await response.json();
        // 确保返回的是数组
        records = Array.isArray(data) ? data : [];
        updateChart();
        updateTable();
        updateStats();
    } catch (error) {
        console.error('加载数据失败:', error);
        records = []; // 确保records是数组
        showToast('加载数据失败: ' + error.message, 'error');
        // 即使加载失败，也尝试更新UI
        updateChart();
        updateTable();
        updateStats();
    }
}

// 处理表单提交
async function handleSubmit(e) {
    e.preventDefault();
    
    const yearValue = yearInput.value.trim();
    const monthValue = monthInput.value.trim();
    
    if (!yearValue || !monthValue) {
        showToast('请填写年份和月份', 'error');
        return;
    }
    
    const year = parseInt(yearValue);
    const month = parseInt(monthValue);
    
    if (isNaN(year) || isNaN(month) || year < 2000 || year > 2100 || month < 1 || month > 12) {
        showToast('年份或月份格式不正确', 'error');
        return;
    }
    const incomeValue = incomeInput.value.trim();
    const costValue = costInput.value.trim();
    const income = incomeValue ? parseFloat(incomeValue) : undefined;
    const cost = costValue ? parseFloat(costValue) : undefined;
    const exerciseTimesValue = exerciseTimesInput.value.trim();
    const sleepHoursValue = sleepHoursInput.value.trim();
    const healthyDaysValue = healthyDaysInput.value.trim();
    const weightValue = weightInput.value.trim();
    const sickDaysValue = sickDaysInput.value.trim();
    const exerciseTimes = exerciseTimesValue ? parseFloat(exerciseTimesValue) : undefined;
    const sleepHours = sleepHoursValue ? parseFloat(sleepHoursValue) : undefined;
    const healthyDays = healthyDaysValue ? parseInt(healthyDaysValue) : undefined;
    const weight = weightValue ? parseFloat(weightValue) : undefined;
    const sickDays = sickDaysValue ? parseInt(sickDaysValue) : undefined;
    
    // 验证至少填写了收入数据或健康数据
    const hasIncomeData = income !== undefined && cost !== undefined && income > 0 && cost > 0;
    const hasHealthData = exerciseTimes !== undefined || sleepHours !== undefined || healthyDays !== undefined || weight !== undefined || sickDays !== undefined;
    
    if (!hasIncomeData && !hasHealthData) {
        showToast('请至少填写收入数据或健康数据', 'error');
        return;
    }
    
    if (hasIncomeData && cost === 0) {
        showToast('生活成本不能为0', 'error');
        return;
    }
    
    // 确保year和month是有效的数字
    if (isNaN(year) || isNaN(month)) {
        showToast('年份或月份格式不正确', 'error');
        return;
    }
    
    const requestData = {
        year: Number(year),
        month: Number(month)
    };
    
    // 如果填写了收入相关数据，则添加到请求中
    if (hasIncomeData) {
        requestData.income = income;
        requestData.cost = cost;
    }
    
    // 如果填写了健康相关数据，则添加到请求中
    if (hasHealthData) {
        if (exerciseTimes !== undefined) requestData.exerciseTimes = exerciseTimes;
        if (sleepHours !== undefined) requestData.sleepHours = sleepHours;
        if (healthyDays !== undefined) requestData.healthyDays = healthyDays;
        if (weight !== undefined) requestData.weight = weight;
        if (sickDays !== undefined) requestData.sickDays = sickDays;
    }
    
    // 调试：打印请求数据
    console.log('发送的请求数据:', requestData);
    
    try {
        let response;
        if (editingRecordId) {
            // 编辑模式：更新记录
            response = await fetch(`/api/records/${editingRecordId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });
        } else {
            // 新增模式：创建记录
            response = await fetch('/api/records', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });
        }
        
        // 检查响应类型
        const contentType = response.headers.get('content-type');
        let data;
        
        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            // 如果不是JSON，尝试读取文本
            const text = await response.text();
            console.error('服务器返回非JSON响应:', text);
            showToast('服务器返回了错误响应，请检查服务器日志', 'error');
            return;
        }
        
        if (response.ok) {
            showToast(editingRecordId ? '记录更新成功！' : '记录保存成功！', 'success');
            cancelEdit(); // 取消编辑模式
            loadRecords();
        } else {
            showToast(data.error || '保存失败', 'error');
        }
    } catch (error) {
        console.error('保存记录时出错:', error);
        showToast('保存失败: ' + error.message, 'error');
    }
}

// 更新预览
function updatePreview() {
    const incomeValue = incomeInput.value.trim();
    const costValue = costInput.value.trim();
    const income = incomeValue ? parseFloat(incomeValue) : 0;
    const cost = costValue ? parseFloat(costValue) : 0;
    
    const exerciseTimesValue = exerciseTimesInput.value.trim();
    const sleepHoursValue = sleepHoursInput.value.trim();
    const healthyDaysValue = healthyDaysInput.value.trim();
    const weightValue = weightInput.value.trim();
    const sickDaysValue = sickDaysInput.value.trim();
    const exerciseTimes = exerciseTimesValue ? parseFloat(exerciseTimesValue) : 0;
    const sleepHours = sleepHoursValue ? parseFloat(sleepHoursValue) : 0;
    const healthyDays = healthyDaysValue ? parseInt(healthyDaysValue) : 0;
    const weight = weightValue ? parseFloat(weightValue) : 0;
    const sickDays = sickDaysValue ? parseInt(sickDaysValue) : 0;
    
    let hasActivePreview = false;
    
    // 更新乾坤指数预览
    if (income > 0 && cost > 0) {
        const index = income / cost;
        previewValue.textContent = index.toFixed(2);
        hasActivePreview = true;
        
        // 根据指数值改变颜色
        if (index >= 1) {
            previewValue.style.color = '#ef4444';
        } else {
            previewValue.style.color = '#10b981';
        }
    } else {
        previewValue.textContent = '--';
    }
    
    // 更新健康指数预览
    if (exerciseTimesValue || sleepHoursValue || healthyDaysValue || weightValue || sickDaysValue) {
        const healthIndex = calculateHealthIndex(exerciseTimes, sleepHours, healthyDays, weight, sickDays);
        previewHealthValue.textContent = healthIndex.toFixed(2);
        hasActivePreview = true;
    } else {
        previewHealthValue.textContent = '--';
    }
    
    if (hasActivePreview) {
        indexPreview.classList.add('active');
    } else {
        indexPreview.classList.remove('active');
    }
}

// 更新图表
function updateChart() {
    const ctx = document.getElementById('qiankunChart').getContext('2d');
    
    // 确保records是数组
    if (!Array.isArray(records)) {
        records = [];
    }
    
    if (records.length === 0) {
        if (chart) {
            chart.destroy();
        }
        return;
    }
    
    // 准备数据
    const labels = records.map(r => `${r.year}年${r.month}月`);
    const qiankunData = records.map(r => r.qiankun_index);
    const healthData = records.map(r => r.health_index || null);
    
    // 检查是否有健康指数数据
    const hasHealthData = healthData.some(v => v !== null && v !== undefined && v !== 0);
    
    // 创建颜色数组（1.0以下绿色，1.0以上红色）
    const backgroundColors = qiankunData.map(value => {
        return value > 1 ? 'rgba(239, 68, 68, 0.6)' : 'rgba(16, 185, 129, 0.6)';
    });
    
    const borderColors = qiankunData.map(value => {
        return value > 1 ? 'rgba(239, 68, 68, 1)' : 'rgba(16, 185, 129, 1)';
    });
    
    // 销毁旧图表
    if (chart) {
        chart.destroy();
    }
    
    // 创建数据集配置
    const datasetConfig = {
        label: '乾坤指数',
        data: qiankunData,
        borderWidth: 3,
        pointBackgroundColor: backgroundColors,
        pointBorderColor: borderColors,
        pointRadius: chartType === 'line' ? 6 : 0,
        pointHoverRadius: chartType === 'line' ? 8 : 0,
        pointBorderWidth: 2,
        fill: chartType === 'line',
        tension: chartType === 'line' ? 0.4 : 0,
        yAxisID: 'y'
    };
    
    // 根据图表类型设置颜色
    let datasets = [];
    
    if (chartType === 'bar') {
        // 柱状图：直接使用颜色数组
        datasetConfig.backgroundColor = backgroundColors;
        datasetConfig.borderColor = borderColors;
        datasets = [datasetConfig];
    } else {
        // 折线图：使用segment功能实现分段颜色
        // 超过1立即变红，低于1立即变绿
        datasetConfig.segment = {
            borderColor: (ctx) => {
                const p0 = ctx.p0;
                const p1 = ctx.p1;
                const value0 = p0.parsed.y;
                const value1 = p1.parsed.y;
                
                // 判断线段颜色：
                // 如果两个点都在1以上（严格大于），显示红色
                // 如果两个点都在1以下（小于等于），显示绿色
                // 如果跨越1，根据起点和终点判断：如果起点>1或终点>1，显示红色；否则显示绿色
                if (value0 > 1 && value1 > 1) {
                    return 'rgba(239, 68, 68, 1)'; // 红色
                } else if (value0 <= 1 && value1 <= 1) {
                    return 'rgba(16, 185, 129, 1)'; // 绿色
                } else {
                    // 跨越1的情况：只要线段有任何部分超过1，就显示红色
                    // 这样可以确保"超过1立刻转为红线"
                    // 如果两个点中有一个>1，说明线段有部分超过1，显示红色
                    if (value0 > 1 || value1 > 1) {
                        return 'rgba(239, 68, 68, 1)'; // 红色
                    }
                    return 'rgba(16, 185, 129, 1)'; // 绿色
                }
            },
            backgroundColor: (ctx) => {
                const p0 = ctx.p0;
                const p1 = ctx.p1;
                const value0 = p0.parsed.y;
                const value1 = p1.parsed.y;
                
                // 判断填充颜色：与边框颜色逻辑一致
                if (value0 > 1 && value1 > 1) {
                    return 'rgba(239, 68, 68, 0.2)'; // 红色填充
                } else if (value0 <= 1 && value1 <= 1) {
                    return 'rgba(16, 185, 129, 0.2)'; // 绿色填充
                } else {
                    // 跨越1的情况：只要线段有任何部分超过1，就显示红色填充
                    // 与边框颜色逻辑一致
                    if (value0 > 1 || value1 > 1) {
                        return 'rgba(239, 68, 68, 0.2)'; // 红色填充
                    }
                    return 'rgba(16, 185, 129, 0.2)'; // 绿色填充
                }
            }
        };
        datasets = [datasetConfig];
    }
    
    // 如果有健康指数数据，添加健康指数数据集（仅折线图）
    if (hasHealthData && chartType === 'line') {
        datasets.push({
            label: '健康指数',
            data: healthData,
            borderColor: '#B48EAD', // Nord 紫色 (nord15) - 使用更纯的紫色
            backgroundColor: 'rgba(180, 142, 173, 0.2)',
            borderWidth: 3,
            pointRadius: 6,
            pointHoverRadius: 8,
            pointBackgroundColor: '#B48EAD', // Nord 紫色 (nord15)
            pointBorderColor: '#ECEFF4', // Nord 最浅色 (nord6)
            pointBorderWidth: 2,
            fill: false,
            tension: 0.4,
            yAxisID: 'y1' // 使用右侧Y轴
        });
    }
    
    // 确保插件已注册
    if (typeof Chart !== 'undefined' && Chart.register) {
        if (!Chart.registry.getPlugin('referenceLine')) {
            Chart.register(referenceLinePlugin);
        }
        // 数据标签插件始终注册，由插件内部根据showDataLabels状态决定是否绘制
        if (!Chart.registry.getPlugin('dataLabel')) {
            Chart.register(dataLabelPlugin);
        }
    }
    
    // 创建新图表
    chart = new Chart(ctx, {
        type: chartType,
        data: {
            labels: labels,
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: getCurrentTheme() === 'light' 
                        ? 'rgba(236, 239, 244, 0.95)' // Nord 最浅色 (nord6)
                        : 'rgba(46, 52, 64, 0.95)', // Nord 最深色 (nord0)
                    titleColor: getCurrentTheme() === 'light' ? '#2E3440' : '#ECEFF4', // nord0 : nord6
                    bodyColor: getCurrentTheme() === 'light' ? '#434C5E' : '#D8DEE9', // nord2 : nord4
                    borderColor: getCurrentTheme() === 'light' ? '#4C566A' : '#4C566A', // nord3
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    z: 1000, // 确保tooltip在数据标签之上
                    callbacks: {
                        label: function(context) {
                            const record = records[context.dataIndex];
                            if (context.datasetIndex === 0) {
                                // 乾坤指数
                                return [
                                    `收入: ${record.income.toLocaleString()} 元`,
                                    `成本: ${record.cost.toLocaleString()} 元`,
                                    `乾坤指数: ${context.parsed.y.toFixed(2)}`
                                ];
                            } else {
                                // 健康指数
                                return [
                                    `健康指数: ${context.parsed.y.toFixed(2)}`,
                                    `运动: ${record.exercise_times || 0}次/月`,
                                    `睡眠: ${record.sleep_hours || 0}小时/天`,
                                    `健康饮食: ${record.healthy_days || 0}天`,
                                    `生病: ${record.sick_days || 0}天`
                                ];
                            }
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    beginAtZero: true,
                    grid: {
                        color: getCurrentTheme() === 'light' 
                            ? 'rgba(76, 86, 106, 0.3)' // Nord (nord3)
                            : 'rgba(76, 86, 106, 0.3)', // Nord (nord3)
                        drawBorder: false
                    },
                    ticks: {
                        color: getCurrentTheme() === 'light' ? '#434C5E' : '#D8DEE9', // nord2 : nord4
                        font: {
                            size: 14,
                            weight: 'normal'
                        },
                        callback: function(value) {
                            // 隐藏1.0的刻度标签，因为插件会绘制蓝色加粗的版本
                            if (value === 1) {
                                return '';
                            }
                            return value.toFixed(1);
                        }
                    },
                    // 添加分界线
                    afterDataLimits: function(scale) {
                        scale.max = Math.max(scale.max, 1.2);
                    }
                },
                y1: {
                    type: 'linear',
                    display: hasHealthData,
                    position: 'right',
                    beginAtZero: true,
                    max: 100,
                    grid: {
                        drawOnChartArea: false, // 只在右侧显示，不绘制网格线
                        drawBorder: false
                    },
                    ticks: {
                        color: '#B48EAD', // Nord 紫色 (nord15)
                        font: {
                            size: 14,
                            weight: 'normal'
                        },
                        callback: function(value) {
                            return value.toFixed(0);
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: getCurrentTheme() === 'light' ? '#434C5E' : '#D8DEE9', // nord2 : nord4
                        font: {
                            size: 14,
                            weight: 'normal'
                        }
                    }
                }
            },
            animation: {
                duration: 1000,
                easing: 'easeInOutQuart'
            }
        }
    });
    
    // 添加分界线（延迟确保图表完全初始化）
    setTimeout(() => {
        addReferenceLine();
    }, 100);
    
    // 应用当前主题颜色
    updateChartColors();
}

// 添加参考线（分界线）
function addReferenceLine() {
    if (!chart) return;
    
    // 插件已经在初始化时注册，只需要更新图表即可
    // 确保插件已注册
    if (typeof Chart !== 'undefined' && Chart.register) {
        if (!Chart.registry.getPlugin('referenceLine')) {
            Chart.register(referenceLinePlugin);
        }
        // 数据标签插件始终注册，由插件内部根据showDataLabels状态决定是否绘制
        if (!Chart.registry.getPlugin('dataLabel')) {
            Chart.register(dataLabelPlugin);
        }
    }
    
    // 更新图表以应用插件
    chart.update('none');
}

// 切换图表类型
function switchChartType(type) {
    chartType = type;
    
    // 更新按钮状态
    if (type === 'line') {
        lineChartBtn.classList.add('active');
        barChartBtn.classList.remove('active');
    } else {
        barChartBtn.classList.add('active');
        lineChartBtn.classList.remove('active');
    }
    
    // 更新图表
    updateChart();
}

// 更新表格
function updateTable() {
    if (records.length === 0) {
        recordsTableBody.innerHTML = `
            <tr>
                                <td colspan="7" class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>暂无记录，请添加第一条记录</p>
                </td>
            </tr>
        `;
        return;
    }
    
    // 创建按时间升序排序的副本用于计算变化率（相对于时间上更早的记录）
    const sortedAsc = [...records].sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
    });
    
    // 创建按时间降序排序的副本用于显示表格（最新的在上面）
    const sortedDesc = [...records].sort((a, b) => {
        if (a.year !== b.year) return b.year - a.year;
        return b.month - a.month;
    });
    
    // 创建时间升序的索引映射，用于查找上一条记录
    const ascIndexMap = new Map();
    sortedAsc.forEach((record, index) => {
        ascIndexMap.set(record.id, index);
    });
    
    recordsTableBody.innerHTML = sortedDesc.map((record) => {
        const currentIndex = record.qiankun_index;
        const isHealthy = currentIndex >= 1;
        const badgeClass = isHealthy ? 'red' : 'green';
        
        // 计算变化率（相对于时间上更早的记录）
        let changeRate = null;
        let changeRateText = '首次记录';
        let changeRateClass = '';
        let statusIcon = '';
        let statusClass = '';
        
        const currentAscIndex = ascIndexMap.get(record.id);
        if (currentAscIndex > 0) {
            const previousRecord = sortedAsc[currentAscIndex - 1];
            const previousIndex = previousRecord.qiankun_index;
            if (previousIndex > 0) {
                changeRate = ((currentIndex - previousIndex) / previousIndex) * 100;
                const isPositive = changeRate >= 0;
                changeRateText = `${isPositive ? '+' : ''}${changeRate.toFixed(2)}%`;
                changeRateClass = isPositive ? 'change-positive' : 'change-negative';
                
                // 根据变化率设置箭头图标
                // 下降（负数）：绿色向下箭头
                // 上升或不变（正数或0）：红色向上箭头
                if (isPositive) {
                    statusIcon = 'fa-arrow-up';
                    statusClass = 'red';
                } else {
                    statusIcon = 'fa-arrow-down';
                    statusClass = 'green';
                }
            } else {
                changeRateText = '--';
            }
        }
        
        const healthIndex = record.health_index || 0;
        const healthIndexDisplay = healthIndex > 0 ? healthIndex.toFixed(2) : '--';
        
        return `
            <tr>
                <td>${record.year}年${record.month}月</td>
                <td>${record.income.toLocaleString()}</td>
                <td>${record.cost.toLocaleString()}</td>
                <td>
                    <span class="index-badge ${badgeClass}">
                        ${currentIndex.toFixed(2)}
                    </span>
                </td>
                <td>
                    ${healthIndex > 0 ? `<span class="index-badge health-badge">${healthIndexDisplay}</span>` : '<span class="text-muted">--</span>'}
                </td>
                <td>
                    <div class="status-cell">
                        ${currentAscIndex === 0 ? '' : `<i class="fas ${statusIcon} status-icon ${statusClass}"></i>`}
                        <span class="change-rate ${changeRateClass}">${changeRateText}</span>
                    </div>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="edit-btn" onclick="editRecord(${record.id})">
                            <i class="fas fa-edit"></i>
                            编辑
                        </button>
                        <button class="delete-btn" onclick="deleteRecord(${record.id})">
                            <i class="fas fa-trash"></i>
                            删除
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// 编辑记录
function editRecord(id) {
    const record = records.find(r => r.id === id);
    if (!record) {
        showToast('记录不存在', 'error');
        return;
    }
    
    // 填充表单
    yearInput.value = record.year;
    monthSelect.value = record.month;
    incomeInput.value = record.income;
    costInput.value = record.cost;
    
    // 填充健康数据
    exerciseTimesInput.value = record.exercise_times || '';
    sleepHoursInput.value = record.sleep_hours || '';
    healthyDaysInput.value = record.healthy_days || '';
    weightInput.value = record.weight || '';
    sickDaysInput.value = record.sick_days || '';
    
    // 更新自定义下拉选择器显示
    updateSelectDisplay();
    
    // 更新预览
    updatePreview();
    
    // 设置编辑模式
    editingRecordId = id;
    
    // 更新表单标题和按钮
    const formHeader = document.querySelector('.input-header h2');
    const submitBtn = recordForm.querySelector('button[type="submit"]');
    const cancelBtn = document.getElementById('cancelEditBtn');
    
    if (formHeader) {
        formHeader.innerHTML = '<i class="fas fa-edit"></i> 编辑记录';
    }
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fas fa-save"></i> 更新记录';
    }
    if (cancelBtn) {
        cancelBtn.style.display = 'flex';
    }
    
    // 滚动到表单
    recordForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    
    showToast('正在编辑记录，修改后点击"更新记录"保存', 'success');
}

// 取消编辑
function cancelEdit() {
    editingRecordId = null;
    
    // 重置表单
    recordForm.reset();
    yearInput.value = new Date().getFullYear();
    indexPreview.classList.remove('active');
    previewValue.textContent = '--';
    previewHealthValue.textContent = '--';
    updateSelectDisplay();
    
    // 恢复表单标题和按钮
    const formHeader = document.querySelector('.input-header h2');
    const submitBtn = recordForm.querySelector('button[type="submit"]');
    const cancelBtn = document.getElementById('cancelEditBtn');
    
    if (formHeader) {
        formHeader.innerHTML = '<i class="fas fa-plus-circle"></i> 添加/更新记录';
    }
    if (submitBtn) {
        submitBtn.innerHTML = '<i class="fas fa-save"></i> 保存记录';
    }
    if (cancelBtn) {
        cancelBtn.style.display = 'none';
    }
}

// 删除记录
async function deleteRecord(id) {
    if (!confirm('确定要删除这条记录吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/records/${id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast('记录已删除', 'success');
            // 如果正在编辑的记录被删除，取消编辑模式
            if (editingRecordId === id) {
                cancelEdit();
            }
            loadRecords();
        } else {
            showToast(data.error || '删除失败', 'error');
        }
    } catch (error) {
        showToast('删除失败: ' + error.message, 'error');
    }
}

// 更新统计信息
function updateStats() {
    if (records.length === 0) {
        document.getElementById('totalMonths').textContent = '0';
        document.getElementById('avgIndex').textContent = '0.00';
        document.getElementById('maxIndex').textContent = '0.00';
        document.getElementById('minIndex').textContent = '0.00';
        return;
    }
    
    const indices = records.map(r => r.qiankun_index);
    const total = indices.reduce((a, b) => a + b, 0);
    const avg = total / indices.length;
    const max = Math.max(...indices);
    const min = Math.min(...indices);
    
    document.getElementById('totalMonths').textContent = records.length;
    document.getElementById('avgIndex').textContent = avg.toFixed(2);
    document.getElementById('maxIndex').textContent = max.toFixed(2);
    document.getElementById('minIndex').textContent = min.toFixed(2);
}

// 显示提示消息
function showToast(message, type = 'success') {
    toast.textContent = '';
    toast.className = `toast ${type} show`;
    
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// 主题切换功能
function getCurrentTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    
    // 更新图标
    if (theme === 'dark') {
        themeIcon.className = 'fas fa-moon';
    } else {
        themeIcon.className = 'fas fa-sun';
    }
    
    // 更新图表颜色
    if (chart) {
        updateChartColors();
    }
}

function updateChartColors() {
    if (!chart || records.length === 0) return;
    
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    
    // 更新图表选项中的颜色（使用 Nord 颜色）
    chart.options.plugins.tooltip.backgroundColor = isLight 
        ? 'rgba(236, 239, 244, 0.95)' // Nord 最浅色 (nord6)
        : 'rgba(46, 52, 64, 0.95)'; // Nord 最深色 (nord0)
    chart.options.plugins.tooltip.titleColor = isLight ? '#2E3440' : '#ECEFF4'; // nord0 : nord6
    chart.options.plugins.tooltip.bodyColor = isLight ? '#434C5E' : '#D8DEE9'; // nord2 : nord4
    chart.options.plugins.tooltip.borderColor = isLight ? '#4C566A' : '#4C566A'; // nord3
    
    // 更新坐标轴颜色和字号（使用 Nord 颜色）
    chart.options.scales.y.grid.color = isLight 
        ? 'rgba(76, 86, 106, 0.3)' // Nord (nord3)
        : 'rgba(76, 86, 106, 0.3)'; // Nord (nord3)
    chart.options.scales.y.ticks.color = isLight ? '#434C5E' : '#D8DEE9'; // nord2 : nord4
    if (chart.options.scales.y.ticks.font) {
        chart.options.scales.y.ticks.font.size = 14;
    }
    chart.options.scales.x.ticks.color = isLight ? '#434C5E' : '#D8DEE9'; // nord2 : nord4
    if (chart.options.scales.x.ticks.font) {
        chart.options.scales.x.ticks.font.size = 14;
    }
    
    // 重新绘制图表并确保分界线显示
    chart.update('none'); // 无动画更新
    
    // 确保分界线插件存在（延迟确保更新完成）
    setTimeout(() => {
        addReferenceLine();
    }, 50);
}

// 自定义下拉选择器功能
function initCustomSelect() {
    const selectText = monthDisplay.querySelector('.select-text');
    const options = monthDropdown.querySelectorAll('.select-option');
    
    // 点击显示区域打开/关闭下拉菜单
    monthDisplay.addEventListener('click', (e) => {
        e.stopPropagation();
        const isActive = monthWrapper.classList.toggle('active');
        monthDisplay.setAttribute('aria-expanded', isActive);
    });
    
    // 键盘导航支持
    monthDisplay.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const isActive = monthWrapper.classList.toggle('active');
            monthDisplay.setAttribute('aria-expanded', isActive);
            if (isActive && options.length > 0) {
                const selectedOption = monthDropdown.querySelector('.select-option.selected');
                if (selectedOption) {
                    selectedOption.focus();
                } else {
                    options[0].focus();
                }
            }
        } else if (e.key === 'Escape') {
            monthWrapper.classList.remove('active');
            monthDisplay.setAttribute('aria-expanded', 'false');
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            monthWrapper.classList.add('active');
            monthDisplay.setAttribute('aria-expanded', 'true');
            if (options.length > 0) {
                const selectedOption = monthDropdown.querySelector('.select-option.selected');
                if (selectedOption) {
                    const currentIndex = Array.from(options).indexOf(selectedOption);
                    const nextIndex = (currentIndex + 1) % options.length;
                    options[nextIndex].focus();
                } else {
                    options[0].focus();
                }
            }
        }
    });
    
    // 点击选项
    options.forEach(option => {
        // 使选项可聚焦
        option.setAttribute('tabindex', '0');
        
        // 点击事件
        option.addEventListener('click', (e) => {
            e.stopPropagation();
            const value = option.getAttribute('data-value');
            const text = option.textContent.trim();
            
            // 更新select元素的值
            monthSelect.value = value;
            
            // 更新显示文本
            if (value === '') {
                selectText.textContent = '选择月份';
                selectText.classList.add('placeholder');
            } else {
                selectText.textContent = text;
                selectText.classList.remove('placeholder');
            }
            
            // 更新选中状态
            options.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
            
            // 关闭下拉菜单
            monthWrapper.classList.remove('active');
            monthDisplay.setAttribute('aria-expanded', 'false');
            monthDisplay.focus();
            
            // 触发change事件
            monthSelect.dispatchEvent(new Event('change', { bubbles: true }));
        });
        
        // 键盘支持
        option.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                option.click();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                const index = Array.from(options).indexOf(option);
                const nextIndex = (index + 1) % options.length;
                options[nextIndex].focus();
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                const index = Array.from(options).indexOf(option);
                const prevIndex = (index - 1 + options.length) % options.length;
                options[prevIndex].focus();
            } else if (e.key === 'Escape') {
                monthWrapper.classList.remove('active');
                monthDisplay.setAttribute('aria-expanded', 'false');
                monthDisplay.focus();
            }
        });
    });
    
    // 点击外部关闭下拉菜单
    document.addEventListener('click', (e) => {
        if (!monthWrapper.contains(e.target)) {
            monthWrapper.classList.remove('active');
            monthDisplay.setAttribute('aria-expanded', 'false');
        }
    });
    
    // 监听select元素的change事件（如果通过其他方式改变值）
    monthSelect.addEventListener('change', () => {
        updateSelectDisplay();
    });
    
    // 初始化显示
    updateSelectDisplay();
}

function updateSelectDisplay() {
    const selectText = monthDisplay.querySelector('.select-text');
    const value = monthSelect.value;
    const selectedOption = monthSelect.options[monthSelect.selectedIndex];
    
    if (value === '') {
        selectText.textContent = '选择月份';
        selectText.classList.add('placeholder');
    } else {
        selectText.textContent = selectedOption.textContent;
        selectText.classList.remove('placeholder');
    }
    
    // 更新下拉菜单中的选中状态
    const options = monthDropdown.querySelectorAll('.select-option');
    options.forEach(option => {
        option.classList.remove('selected');
        if (option.getAttribute('data-value') === value) {
            option.classList.add('selected');
        }
    });
}

// 将函数暴露到全局作用域
window.deleteRecord = deleteRecord;
window.editRecord = editRecord;
window.cancelEdit = cancelEdit;

