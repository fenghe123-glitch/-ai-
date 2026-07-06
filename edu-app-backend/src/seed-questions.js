function rand(arr) { return arr[Math.floor(Math.random() * arr.length)] }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min }

const LETTERS = ['A', 'B', 'C', 'D']

function stripOptionLabel(option) {
  return String(option).replace(/^[A-D][.．、]\s*/, '').trim()
}

function shuffle(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function normalizeChoiceOptions(options, answer) {
  if (!Array.isArray(options) || !/^[A-D]$/.test(answer || '')) {
    return { options, answer }
  }

  const correctIndex = answer.charCodeAt(0) - 65
  const normalized = options.map((option, index) => ({
    text: stripOptionLabel(option),
    correct: index === correctIndex,
  }))
  const shuffled = shuffle(normalized)

  return {
    options: shuffled.map((item, index) => `${LETTERS[index]}. ${item.text}`),
    answer: LETTERS[shuffled.findIndex(item => item.correct)],
  }
}

const questionTemplates = {
  chinese: {
    '字词积累': () => {
      const words = ['栩栩如生', '兴高采烈', '津津有味', '恍然大悟', '语重心长']
      const w = rand(words)
      return {
        content: `下列词语中，与"${w}"意思最接近的一项是（　　）`,
        options: ['A. 眉飞色舞', 'B. 兴致勃勃', 'C. 津津有味', 'D. 聚精会神'],
        answer: 'B',
      }
    },
    '阅读理解': () => {
      const articles = [
        '春天来了，小草从地里探出头来，花儿也竞相开放。',
        '小明每天早上都会去公园跑步，他觉得运动让生活更美好。',
      ]
      return {
        content: `阅读下面短文，回答问题。\n\n${rand(articles)}\n\n这段文字主要写了什么？（　　）`,
        options: ['A. 描写了春天的景色', 'B. 讲述了运动的好处', 'C. 说明了健康的重要性', 'D. 介绍了公园的变化'],
        answer: 'A',
      }
    },
    '作文表达': () => {
      const topics = ['我的好朋友', '难忘的一天', '假如我是老师', '家乡的四季']
      return {
        content: `请以"${rand(topics)}"为题，写一篇不少于300字的作文。要求：语句通顺，内容具体，情感真实。`,
        options: null,
        answer: '（作文题，无标准答案）',
      }
    },
    '古诗词默写': () => {
      const poems = [
        { q: '床前明月光，________。', a: '疑是地上霜' },
        { q: '春眠不觉晓，________。', a: '处处闻啼鸟' },
        { q: '白日依山尽，________。', a: '黄河入海流' },
      ]
      const p = rand(poems)
      return {
        content: `默写古诗：${p.q}`,
        options: null,
        answer: p.a,
      }
    },
    '语法修辞': () => {
      return {
        content: '下列句子中，使用了比喻修辞手法的一项是（　　）',
        options: ['A. 他像一只勤劳的蜜蜂，整天忙个不停。', 'B. 教室里静得连一根针掉在地上都能听见。', 'C. 小鸟在树上欢快地唱歌。', 'D. 这道题太难了，我想了整整一个小时。'],
        answer: 'A',
      }
    },
    '标点符号': () => {
      return {
        content: '下列句子中，标点符号使用正确的一项是（　　）',
        options: ['A. 他说："我今天很高兴。"', 'B. 我喜欢的水果有苹果、香蕉、和橘子。', 'C. 你今天吃饭了吗？', 'D. 春天来了，花儿开了；草儿绿了。'],
        answer: 'A',
      }
    },
    '段落概括': () => {
      return {
        content: '阅读下面段落，用最简洁的语言概括其主要内容（不超过20字）。\n\n"近年来，随着科技的发展，智能手机已经成为人们生活中不可或缺的一部分。无论是学习、工作还是娱乐，手机都发挥着重要作用。"',
        options: null,
        answer: '智能手机成为人们生活中不可或缺的部分。',
      }
    },
  },

  math: {
    '整数运算': () => {
      const a = randInt(10, 99), b = randInt(10, 99), c = randInt(1, 9)
      return {
        content: `计算：${a} + ${b} \u00d7 ${c} = （　　）`,
        options: [`A. ${a + b * c}`, `B. ${(a + b) * c}`, `C. ${a + b + c}`, `D. ${a * b + c}`],
        answer: 'A',
      }
    },
    '分数运算': () => {
      const nums = [2, 3, 4, 5, 6]
      const [a, b, c] = [rand(nums), rand(nums), rand(nums)]
      return {
        content: `计算：${a}/${b} + ${c}/${b} = （　　）`,
        options: [`A. ${a + c}/${b}`, `B. ${a + c}/${b * 2}`, `C. ${a * c}/${b}`, `D. ${a}/${b + c}`],
        answer: 'A',
      }
    },
    '小数运算': () => {
      const a = (randInt(1, 99) / 10).toFixed(1)
      const b = (randInt(1, 99) / 10).toFixed(1)
      const sum = (parseFloat(a) + parseFloat(b)).toFixed(1)
      return {
        content: `计算：${a} + ${b} = （　　）`,
        options: [`A. ${sum}`, `B. ${(parseFloat(sum) + 0.1).toFixed(1)}`, `C. ${(parseFloat(sum) - 0.1).toFixed(1)}`, `D. ${(parseFloat(a) * parseFloat(b)).toFixed(1)}`],
        answer: 'A',
      }
    },
    '方程求解': () => {
      const a = randInt(2, 9), b = randInt(5, 30)
      const x = b / a
      const xStr = Number.isInteger(x) ? String(x) : x.toFixed(1)
      return {
        content: `解方程：${a}x = ${b}，则 x = （　　）`,
        options: [`A. ${xStr}`, `B. ${(b + a).toFixed(1)}`, `C. ${(b - a).toFixed(1)}`, `D. ${(b * a).toFixed(1)}`],
        answer: 'A',
      }
    },
    '几何图形': () => {
      const w = randInt(3, 12), h = randInt(2, 10)
      return {
        content: `一个长方形的长是 ${w} 厘米，宽是 ${h} 厘米，它的面积是（　　）平方厘米。`,
        options: [`A. ${w * h}`, `B. ${(w + h) * 2}`, `C. ${w + h}`, `D. ${w * h * 2}`],
        answer: 'A',
      }
    },
    '应用题': () => {
      const speed = randInt(40, 80), time = randInt(2, 5)
      return {
        content: `一辆汽车以每小时 ${speed} 千米的速度行驶了 ${time} 小时，它一共行驶了多少千米？（　　）`,
        options: [`A. ${speed * time} 千米`, `B. ${speed + time} 千米`, `C. ${speed / time} 千米`, `D. ${speed - time} 千米`],
        answer: 'A',
      }
    },
    '数据统计': () => {
      const nums = [randInt(70, 100), randInt(70, 100), randInt(70, 100), randInt(70, 100), randInt(70, 100)]
      const sum = nums.reduce((a, b) => a + b, 0)
      const avg = sum / nums.length
      return {
        content: `小明五次测验的成绩分别是 ${nums.join('、')} 分，他的平均分是（　　）分。`,
        options: [`A. ${avg}`, `B. ${avg + 2}`, `C. ${avg - 2}`, `D. ${nums[0]}`],
        answer: 'A',
      }
    },
    '比例与百分数': () => {
      const total = randInt(100, 500), percent = randInt(10, 90)
      const result = Math.round(total * percent / 100)
      return {
        content: `某班共有 ${total} 名学生，其中 ${percent}% 的学生参加了兴趣小组，参加兴趣小组的学生有（　　）人。`,
        options: [`A. ${result}`, `B. ${result + 5}`, `C. ${result - 5}`, `D. ${total - result}`],
        answer: 'A',
      }
    },
  },

  english: {
    '词汇辨析': () => {
      return {
        content: 'I ______ reading books.（　　）',
        options: ['A. like', 'B. likes', 'C. liked', 'D. liking'],
        answer: 'A',
      }
    },
    '语法填空': () => {
      return {
        content: 'If it ______ tomorrow, we will go for a picnic.（　　）',
        options: ['A. rains', 'B. will rain', 'C. rained', 'D. is raining'],
        answer: 'A',
      }
    },
    '阅读理解': () => {
      return {
        content: 'Read the passage and answer the question.\n\n"Tom is a middle school student. He gets up at 6:30 every morning and goes to school by bike. He likes English very much."\n\nHow does Tom go to school?（　　）',
        options: ['A. By bus', 'B. By bike', 'C. On foot', 'D. By car'],
        answer: 'B',
      }
    },
    '完形填空': () => {
      return {
        content: 'My name is Li Ming. I am a student. I ______ in Grade Five. I like ______ basketball.（　　）',
        options: ['A. am; play', 'B. am; playing', 'C. is; playing', 'D. are; to play'],
        answer: 'B',
      }
    },
    '听力理解': () => {
      return {
        content: 'Listen to the dialogue and choose the best answer.\n\nMan: What time is it now?\nWoman: It\'s half past eight.\n\nWhat time is it now?（　　）',
        options: ['A. 8:00', 'B. 8:30', 'C. 9:00', 'D. 7:30'],
        answer: 'B',
      }
    },
    '书面表达': () => {
      const topics = ['My Favorite Season', 'My School Life', 'A Happy Weekend']
      return {
        content: `请以 "${rand(topics)}" 为题，用英语写一篇不少于80词的短文。`,
        options: null,
        answer: '（作文题，无标准答案）',
      }
    },
    '句型转换': () => {
      return {
        content: '将下列句子改为一般疑问句：\n\n"He goes to school by bus every day."\n\n改为：______ he ______ to school by bus every day?（　　）',
        options: ['A. Does; go', 'B. Do; goes', 'C. Is; going', 'D. Did; went'],
        answer: 'A',
      }
    },
  },
}

function generateQuestion(subject, knowledgePoint, qType, idx) {
  const tpl = questionTemplates[subject]?.[knowledgePoint]
  let content, answer, options

  if (tpl) {
    const result = tpl()
    content = result.content
    answer = result.answer
    options = result.options
  } else {
    if (qType === 'choice') {
      content = `第${idx}题：下列说法正确的是（　　）`
      options = ['A. 正确', 'B. 错误', 'C. 不确定', 'D. 以上都不对']
      answer = 'A'
    } else if (qType === 'fill') {
      content = `第${idx}题：在横线上填入正确的内容。`
      answer = '正确答案'
    } else {
      content = `第${idx}题：请简要回答下列问题。`
      answer = '标准解答过程'
    }
  }

  if (options) {
    const normalized = normalizeChoiceOptions(options, answer)
    options = normalized.options
    answer = normalized.answer
  }

  return { content, answer, options: options ? JSON.stringify(options) : null }
}

module.exports = { generateQuestion, normalizeChoiceOptions }
