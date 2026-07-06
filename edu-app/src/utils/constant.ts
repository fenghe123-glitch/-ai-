// 学段
export const STAGES = [
  { value: 'primary', label: '小学', grades: [1, 2, 3, 4, 5] },
  { value: 'middle', label: '初中', grades: [6, 7, 8, 9] },
]

// 科目
export const SUBJECTS = [
  { value: 'chinese', label: '语文', color: '#ff6b6b', icon: '文' },
  { value: 'math', label: '数学', color: '#2b7efb', icon: '数' },
  { value: 'english', label: '英语', color: '#51cf66', icon: '英' },
]

// 年份
export const YEARS = [2024, 2025, 2026]

// 试卷类型
export const PAPER_TYPES = [
  { value: 'unit', label: '单元测试' },
  { value: 'midterm', label: '期中考试' },
  { value: 'final', label: '期末考试' },
]

// 行政区
export const DISTRICTS = [
  '浦东新区', '黄浦区', '静安区', '徐汇区', '长宁区',
  '普陀区', '虹口区', '杨浦区', '闵行区', '宝山区',
  '嘉定区', '金山区', '松江区', '青浦区', '奉贤区', '崇明区',
]

// 学校梯队
export const SCHOOL_LEVELS = [
  { value: 'first', label: '一梯队' },
  { value: 'second', label: '二梯队' },
  { value: 'district', label: '区统考' },
]

// 教材版本
export const TEXTBOOK_VERSIONS = {
  chinese: '部编版（五四学制）',
  math: '沪教版上海专用',
  english: '牛津上海版试用本',
}

// 错题标签
export const ERROR_TAGS = [
  { value: 'misread', label: '审题失误' },
  { value: 'calculation', label: '计算错误' },
  { value: 'forget', label: '知识点遗忘' },
  { value: 'composition', label: '作文失分' },
]

// 题目类型
export const QUESTION_TYPES = [
  { value: 'choice', label: '选择题' },
  { value: 'fill', label: '填空题' },
  { value: 'judge', label: '判断题' },
  { value: 'short', label: '简答题' },
  { value: 'essay', label: '作文题' },
]
