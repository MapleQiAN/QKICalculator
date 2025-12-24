const express = require('express');
const path = require('path');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
const PORT = 3000;

// 中间件
app.use(cors());
app.use(express.json());

// 初始化数据库
const db = new Database('qiankun.db');

// 创建表
db.exec(`
  CREATE TABLE IF NOT EXISTS records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    income REAL NOT NULL,
    cost REAL NOT NULL,
    qiankun_index REAL NOT NULL,
    exercise_times REAL DEFAULT 0,
    sleep_hours REAL DEFAULT 0,
    healthy_days INTEGER DEFAULT 0,
    weight REAL DEFAULT 0,
    height REAL DEFAULT 0,
    sick_days INTEGER DEFAULT 0,
    health_index REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(year, month)
  )
`);

// 健康指数计算函数
// 身高固定为174cm
const FIXED_HEIGHT = 174;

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
  const daysInMonth = 30; // 简化处理，假设每月30天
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
  
  return Math.round(healthIndex * 100) / 100; // 保留两位小数
}

// API路由（必须在静态文件中间件之前）

// 获取所有记录
app.get('/api/records', (req, res) => {
  try {
    const records = db.prepare('SELECT * FROM records ORDER BY year ASC, month ASC').all();
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 添加新记录
app.post('/api/records', (req, res) => {
  try {
    const { year, month, income, cost, exerciseTimes, sleepHours, healthyDays, weight, sickDays } = req.body;
    
    // 验证年份和月份
    if (year === undefined || year === null || month === undefined || month === null || year === '' || month === '') {
      console.log('Missing year or month:', { year, month, body: req.body });
      return res.status(400).json({ error: '缺少必要参数：年份和月份' });
    }
    
    // 转换为数字
    const yearNum = Number(year);
    const monthNum = Number(month);
    
    if (isNaN(yearNum) || isNaN(monthNum) || yearNum < 2000 || yearNum > 2100 || monthNum < 1 || monthNum > 12) {
      console.log('Invalid year or month:', { year: yearNum, month: monthNum, original: { year, month }, body: req.body });
      return res.status(400).json({ error: '年份或月份格式不正确' });
    }
    
    // 计算乾坤指数（如果提供了收入和成本数据）
    let qiankunIndex = 0;
    if (income !== undefined && cost !== undefined && income > 0 && cost > 0) {
      if (cost === 0) {
        return res.status(400).json({ error: '生活成本不能为0' });
      }
      qiankunIndex = income / cost;
    }
    
    // 计算健康指数（如果提供了健康相关数据）
    const healthIndex = (exerciseTimes !== undefined || sleepHours !== undefined || healthyDays !== undefined || weight !== undefined || sickDays !== undefined)
      ? calculateHealthIndex(
          exerciseTimes || 0,
          sleepHours || 0,
          healthyDays || 0,
          weight || 0,
          sickDays || 0
        )
      : 0;
    
    // 检查是否已存在该月份记录
    const existing = db.prepare('SELECT * FROM records WHERE year = ? AND month = ?').get(yearNum, monthNum);
    
    if (existing) {
      // 更新现有记录：如果新值未提供，则保留原有值
      const finalIncome = income !== undefined ? income : existing.income;
      const finalCost = cost !== undefined ? cost : existing.cost;
      const finalExerciseTimes = exerciseTimes !== undefined ? exerciseTimes : existing.exercise_times;
      const finalSleepHours = sleepHours !== undefined ? sleepHours : existing.sleep_hours;
      const finalHealthyDays = healthyDays !== undefined ? healthyDays : existing.healthy_days;
      const finalWeight = weight !== undefined ? weight : existing.weight;
      const finalSickDays = sickDays !== undefined ? sickDays : existing.sick_days;
      
      // 重新计算乾坤指数（如果收入或成本有变化，或者之前没有计算过）
      let finalQiankunIndex = existing.qiankun_index;
      if (income !== undefined || cost !== undefined) {
        if (finalIncome > 0 && finalCost > 0) {
          finalQiankunIndex = finalIncome / finalCost;
        } else if (income !== undefined || cost !== undefined) {
          // 如果明确提供了0或负数，则设为0
          finalQiankunIndex = 0;
        }
      }
      
      // 重新计算健康指数（如果健康数据有变化，或者之前没有计算过）
      let finalHealthIndex = existing.health_index;
      if (exerciseTimes !== undefined || sleepHours !== undefined || healthyDays !== undefined || weight !== undefined || sickDays !== undefined) {
        finalHealthIndex = calculateHealthIndex(
          finalExerciseTimes ?? 0,
          finalSleepHours ?? 0,
          finalHealthyDays ?? 0,
          finalWeight ?? 0,
          finalSickDays ?? 0
        );
      }
      
      // 更新现有记录
      const stmt = db.prepare(`
        UPDATE records 
        SET income = ?, cost = ?, qiankun_index = ?,
            exercise_times = ?, sleep_hours = ?, healthy_days = ?,
            weight = ?, height = ?, sick_days = ?, health_index = ?
        WHERE year = ? AND month = ?
      `);
      stmt.run(
        finalIncome, finalCost, finalQiankunIndex,
        finalExerciseTimes ?? 0, finalSleepHours ?? 0, finalHealthyDays ?? 0,
        finalWeight ?? 0, FIXED_HEIGHT, finalSickDays ?? 0, finalHealthIndex,
        yearNum, monthNum
      );
      
      res.json({ success: true, qiankunIndex: finalQiankunIndex, healthIndex: finalHealthIndex });
    } else {
      // 插入新记录
      const stmt = db.prepare(`
        INSERT INTO records (year, month, income, cost, qiankun_index,
                             exercise_times, sleep_hours, healthy_days,
                             weight, height, sick_days, health_index)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        yearNum, monthNum, (income !== undefined ? income : 0), (cost !== undefined ? cost : 0), qiankunIndex,
        exerciseTimes || 0, sleepHours || 0, healthyDays || 0,
        weight || 0, FIXED_HEIGHT, sickDays || 0, healthIndex
      );
      
      res.json({ success: true, qiankunIndex, healthIndex });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 更新记录
app.put('/api/records/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { year, month, income, cost, exerciseTimes, sleepHours, healthyDays, weight, sickDays } = req.body;
    
    // 验证年份和月份
    if (year === undefined || year === null || month === undefined || month === null || year === '' || month === '') {
      console.log('PUT Missing year or month:', { year, month, body: req.body });
      return res.status(400).json({ error: '缺少必要参数：年份和月份' });
    }
    
    // 转换为数字
    const yearNum = Number(year);
    const monthNum = Number(month);
    
    if (isNaN(yearNum) || isNaN(monthNum) || yearNum < 2000 || yearNum > 2100 || monthNum < 1 || monthNum > 12) {
      console.log('PUT Invalid year or month:', { year: yearNum, month: monthNum, original: { year, month }, body: req.body });
      return res.status(400).json({ error: '年份或月份格式不正确' });
    }
    
    // 检查记录是否存在
    const existing = db.prepare('SELECT * FROM records WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: '记录不存在' });
    }
    
    // 检查是否与其他记录的年月冲突（排除当前记录）
    const conflict = db.prepare('SELECT id FROM records WHERE year = ? AND month = ? AND id != ?').get(yearNum, monthNum, id);
    if (conflict) {
      return res.status(400).json({ error: '该年月已存在其他记录' });
    }
    
    // 更新记录：如果新值未提供，则保留原有值
    const finalIncome = income !== undefined ? income : existing.income;
    const finalCost = cost !== undefined ? cost : existing.cost;
    const finalExerciseTimes = exerciseTimes !== undefined ? exerciseTimes : existing.exercise_times;
    const finalSleepHours = sleepHours !== undefined ? sleepHours : existing.sleep_hours;
    const finalHealthyDays = healthyDays !== undefined ? healthyDays : existing.healthy_days;
    const finalWeight = weight !== undefined ? weight : existing.weight;
    const finalSickDays = sickDays !== undefined ? sickDays : existing.sick_days;
    
    // 重新计算乾坤指数（如果收入或成本有变化，或者之前没有计算过）
    let finalQiankunIndex = existing.qiankun_index;
    if (income !== undefined || cost !== undefined) {
      if (finalIncome > 0 && finalCost > 0) {
        if (finalCost === 0) {
          return res.status(400).json({ error: '生活成本不能为0' });
        }
        finalQiankunIndex = finalIncome / finalCost;
      } else if (income !== undefined || cost !== undefined) {
        // 如果明确提供了0或负数，则设为0
        finalQiankunIndex = 0;
      }
    }
    
    // 重新计算健康指数（如果健康数据有变化，或者之前没有计算过）
    let finalHealthIndex = existing.health_index;
    if (exerciseTimes !== undefined || sleepHours !== undefined || healthyDays !== undefined || weight !== undefined || sickDays !== undefined) {
      finalHealthIndex = calculateHealthIndex(
        finalExerciseTimes ?? 0,
        finalSleepHours ?? 0,
        finalHealthyDays ?? 0,
        finalWeight ?? 0,
        finalSickDays ?? 0
      );
    }
    
    // 更新记录
    const stmt = db.prepare(`
      UPDATE records 
      SET year = ?, month = ?, income = ?, cost = ?, qiankun_index = ?,
          exercise_times = ?, sleep_hours = ?, healthy_days = ?,
          weight = ?, height = ?, sick_days = ?, health_index = ?
      WHERE id = ?
    `);
    stmt.run(
      yearNum, monthNum, finalIncome, finalCost, finalQiankunIndex,
      finalExerciseTimes ?? 0, finalSleepHours ?? 0, finalHealthyDays ?? 0,
      finalWeight ?? 0, FIXED_HEIGHT, finalSickDays ?? 0, finalHealthIndex,
      id
    );
    
    res.json({ success: true, qiankunIndex: finalQiankunIndex, healthIndex: finalHealthIndex });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 删除记录
app.delete('/api/records/:id', (req, res) => {
  try {
    const { id } = req.params;
    const stmt = db.prepare('DELETE FROM records WHERE id = ?');
    const result = stmt.run(id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: '记录不存在' });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 静态文件中间件（必须在API路由之后）
app.use(express.static('public'));

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 服务器运行在 http://localhost:${PORT}`);
});

