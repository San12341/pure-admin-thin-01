<template>
  <div class="order-list-container">
    <!-- 顶部筛选区 -->
    <div class="filter-container">
      <el-form :model="searchForm" :inline="true" class="filter-form">
        <!-- 基础筛选 -->
        <el-form-item label="订单状态">
          <el-select v-model="searchForm.status" placeholder="请选择订单状态" clearable multiple>
            <el-option label="待审核" value="pendingReview" />
            <el-option label="已审核" value="reviewed" />
            <el-option label="待发货" value="pendingShipment" />
            <el-option label="已发货" value="shipped" />
            <el-option label="已完成" value="completed" />
            <el-option label="已取消" value="cancelled" />
            <el-option label="异常" value="exception" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="searchForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DD HH:mm"
            clearable
          />
        </el-form-item>
        
        <el-form-item label="订单号">
          <el-input v-model="searchForm.orderNo" placeholder="请输入订单号" clearable />
        </el-form-item>
        
        <!-- 业务筛选 -->
        <el-form-item label="客户名称/ID">
          <el-select v-model="searchForm.customer" placeholder="请选择客户" clearable multiple filterable remote :remote-method="remoteSearchCustomer">
            <el-option
              v-for="item in customerOptions"
              :key="item.value"
              :label="`${item.label} (${item.contact} ${item.phone})`"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="支付方式">
          <el-select v-model="searchForm.paymentMethod" placeholder="请选择支付方式" clearable multiple>
            <el-option label="在线支付" value="online" />
            <el-option label="账期" value="credit" />
            <el-option label="对公转账" value="corporate" />
          </el-select>
        </el-form-item>
        
        <el-form-item label="商品名称">
          <el-select v-model="searchForm.productName" placeholder="请选择商品" clearable multiple filterable remote :remote-method="remoteSearchProduct">
            <el-option
              v-for="item in productOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        
        <el-form-item label="订单金额">
          <el-input-number v-model="searchForm.amountMin" :min="0" placeholder="最小值" />
          <span class="amount-separator">-</span>
          <el-input-number v-model="searchForm.amountMax" :min="0" placeholder="最大值" />
        </el-form-item>
        
        <el-form-item>
          <el-button type="primary" @click="onSearch">搜索</el-button>
          <el-button @click="onReset">重置</el-button>
        </el-form-item>
      </el-form>
      
      <!-- 快捷筛选 -->
      <div class="quick-filter">
        <el-tag @click="quickFilter('todayPending')" effect="plain">今日待处理</el-tag>
        <el-tag @click="quickFilter('overdueUnpaid')" effect="plain">超期未支付</el-tag>
        <el-tag @click="quickFilter('outOfStock')" effect="plain">库存不足</el-tag>
      </div>
    </div>
    
    <!-- 中部列表区 -->
    <PureTableBar
      title="订单列表"
      :columns="columns"
      @refresh="onSearch"
    >
      <template #buttons>
        <!-- 这里可以添加自定义按钮，如导出等 -->
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          row-key="id"
          adaptive
          :adaptiveConfig="{ offsetBottom: 108 }"
          align-whole="center"
          table-layout="auto"
          :loading="loading"
          :size="size"
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="{ ...pagination, size }"
          :header-cell-style="{
            background: 'var(--el-fill-color-light)',
            color: 'var(--el-text-color-primary)'
          }"
          @selection-change="handleSelectionChange"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <el-button type="primary" size="small" @click="viewDetail(row)" plain>查看详情</el-button>
            <el-button v-if="row.status === 'pendingReview'" type="success" size="small" @click="approveOrder(row)" plain>审核</el-button>
            <el-button v-if="row.status === 'pendingReview'" type="danger" size="small" @click="rejectOrder(row)" plain>驳回</el-button>
            <el-button v-if="row.status === 'pendingShipment'" type="warning" size="small" @click="shipOrder(row)" plain>发货</el-button>
          </template>
        </pure-table>
      </template>
    </PureTableBar>
    
    <!-- 底部操作区 -->
    <div class="bottom-operation">
      <div class="batch-operation" v-if="selectedRows.length > 0">
        <el-button type="success" @click="batchApprove">批量审核</el-button>
        <el-button type="danger" @click="batchCancel">批量取消</el-button>
        <el-button type="primary" @click="batchExport">批量导出</el-button>
      </div>
      <div class="data-statistics">
        当前筛选结果共 {{ pagination.total }} 条，其中待处理 {{ pendingCount }} 条
      </div>
    </div>
    
    <!-- 商品详情弹窗 -->
    <el-dialog
      v-model="productDetailVisible"
      title="商品详情"
      width="50%"
    >
      <el-table :data="currentOrderProducts" stripe style="width: 100%">
        <el-table-column prop="name" label="商品名称" />
        <el-table-column prop="specification" label="规格" />
        <el-table-column prop="quantity" label="数量" />
        <el-table-column prop="price" label="单价" formatter="formatCurrency" />
        <el-table-column prop="total" label="小计" formatter="formatCurrency" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { PureTableBar } from '@/components/RePureTableBar'
import { ElMessage } from 'element-plus'
import type { TableColumnList } from '@/types/global'
import { formatCurrency } from '@/utils/format'

// 表格引用
const tableRef = ref()

// 加载状态
const loading = ref(false)

// 表格数据
const dataList = ref([])

// 选中的行
const selectedRows = ref([])

// 分页配置
const pagination = reactive({
  currentPage: 1,
  pageSize: 20,
  total: 0
})

// 搜索表单
const searchForm = reactive({
  status: [],
  dateRange: [],
  orderNo: '',
  customer: [],
  paymentMethod: [],
  productName: [],
  amountMin: null,
  amountMax: null
})

// 客户选项
const customerOptions = ref([])

// 商品选项
const productOptions = ref([])

// 商品详情弹窗
const productDetailVisible = ref(false)

// 当前订单商品
const currentOrderProducts = ref([])

// 待处理订单数量
const pendingCount = computed(() => {
  return dataList.value.filter(item => item.status === 'pendingReview' || item.status === 'pendingShipment').length
})

// 格式化订单号
const formatOrderNo = (row: any) => {
  return `<a href="javascript:void(0);" class="order-no-link" @click="viewDetail(row)">${row.orderNo}</a>`
}

// 格式化客户信息
const formatCustomer = (row: any) => {
  return `<a href="javascript:void(0);" class="customer-link">${row.customer.name}</a> (${row.customer.contact} ${row.customer.phone})`
}

// 格式化下单时间
const formatCreateTime = (row: any) => {
  return new Date(row.createTime).toLocaleString('zh-CN', { hour12: false }).slice(0, 16)
}

// 格式化商品概览
const formatProducts = (row: any) => {
  if (row.products.length === 0) return ''
  if (row.products.length === 1) return row.products[0].name + ' ' + row.products[0].specification
  if (row.products.length === 2) return row.products[0].name + ' ' + row.products[0].specification + '、' + row.products[1].name + ' ' + row.products[1].specification
  return row.products[0].name + ' ' + row.products[0].specification + '、' + row.products[1].name + ' ' + row.products[1].specification + ' 等' + row.products.length + '件'
}

// 格式化订单金额
const formatAmount = (row: any) => {
  const amount = row.amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const freight = row.freight.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `<span class="${row.amount > 10000 ? 'amount-highlight' : ''}">¥${amount}（含运费 ¥${freight}）</span>`
}

// 格式化支付状态
const formatPaymentStatus = (row: any) => {
  let type = ''
  let label = ''
  switch (row.paymentStatus) {
    case 'pending':
      type = 'warning'
      label = '待支付'
      break
    case 'paid':
      type = 'success'
      label = '已支付'
      break
    case 'overdue':
      type = 'danger'
      label = '超期'
      break
    default:
      type = 'info'
      label = '未知'
  }
  return `<el-tag type="${type}" size="small">${label}</el-tag>`
}

// 格式化订单状态
const formatStatus = (row: any) => {
  const statusMap = {
    pendingReview: '待审核',
    reviewed: '已审核',
    pendingShipment: '待发货',
    shipped: '已发货',
    completed: '已完成',
    cancelled: '已取消',
    exception: '异常'
  }
  
  // 订单状态进度条
  const steps = [
    { status: 'pendingReview', label: '待审核' },
    { status: 'reviewed', label: '已审核' },
    { status: 'pendingShipment', label: '待发货' },
    { status: 'shipped', label: '已发货' },
    { status: 'completed', label: '已完成' }
  ]
  
  let currentIndex = steps.findIndex(step => step.status === row.status)
  if (currentIndex === -1) currentIndex = steps.length - 1
  
  return `
    <el-steps :current="${currentIndex}" size="small" finish-status="success">
      ${steps.map((step, index) => `
        <el-step
          :title="'${step.label}'"
          :status="${index <= currentIndex ? 'success' : 'wait'}"
        />
      `).join('')}
    </el-steps>
  `
}

// 表格列配置
const columns: TableColumnList = [
  {
    type: 'selection',
    width: 55,
    fixed: 'left'
  },
  {
    label: '订单号',
    prop: 'orderNo',
    width: 180,
    fixed: 'left',
    formatter: formatOrderNo,
    cellStyle: {
      fontWeight: 'bold'
    }
  },
  {
    label: '客户信息',
    prop: 'customer',
    width: 220,
    formatter: formatCustomer
  },
  {
    label: '下单时间',
    prop: 'createTime',
    width: 180,
    sortable: true,
    formatter: formatCreateTime
  },
  {
    label: '商品概览',
    prop: 'products',
    minWidth: 200,
    formatter: formatProducts,
    cellStyle: {
      cursor: 'pointer'
    },
    cellClick: (row: any) => {
      showProductDetail(row)
    }
  },
  {
    label: '订单金额',
    prop: 'amount',
    width: 180,
    formatter: formatAmount
  },
  {
    label: '支付状态',
    prop: 'paymentStatus',
    width: 120,
    formatter: formatPaymentStatus
  },
  {
    label: '订单状态',
    prop: 'status',
    width: 180,
    formatter: formatStatus
  },
  {
    label: '操作',
    prop: 'operation',
    width: 180,
    fixed: 'right',
    slot: 'operation'
  }
]

// 远程搜索客户
const remoteSearchCustomer = (query: string) => {
  // 这里应该调用后端接口搜索客户，这里模拟数据
  if (query === '') {
    customerOptions.value = []
    return
  }
  
  customerOptions.value = [
    { value: 1, label: '张三', contact: '张经理', phone: '13800138000' },
    { value: 2, label: '李四', contact: '李总', phone: '13900139000' },
    { value: 3, label: '王五', contact: '王主管', phone: '13700137000' }
  ].filter(item => item.label.includes(query) || item.contact.includes(query) || item.phone.includes(query))
}

// 远程搜索商品
const remoteSearchProduct = (query: string) => {
  // 这里应该调用后端接口搜索商品，这里模拟数据
  if (query === '') {
    productOptions.value = []
    return
  }
  
  productOptions.value = [
    { value: 1, label: '商品A' },
    { value: 2, label: '商品B' },
    { value: 3, label: '商品C' },
    { value: 4, label: '商品D' },
    { value: 5, label: '商品E' }
  ].filter(item => item.label.includes(query))
}

// 搜索
const onSearch = () => {
  loading.value = true
  
  // 构建请求参数
  const params = {
    page: pagination.currentPage,
    size: pagination.pageSize,
    status: searchForm.status.join(','),
    startDate: searchForm.dateRange[0] || '',
    endDate: searchForm.dateRange[1] || '',
    orderNo: searchForm.orderNo,
    customerId: searchForm.customer.join(','),
    paymentMethod: searchForm.paymentMethod.join(','),
    productName: searchForm.productName.join(','),
    amountMin: searchForm.amountMin || 0,
    amountMax: searchForm.amountMax || 99999999
  }
  
  // 调用后端接口获取订单数据
  // 这里使用setTimeout模拟异步请求
  setTimeout(() => {
    // 模拟后端返回的数据
    const mockData = {
      success: true,
      data: {
        list: [
          {
            id: 1,
            orderNo: 'ORD202511040001',
            customer: {
              id: 1,
              name: '张三',
              contact: '张经理',
              phone: '13800138000'
            },
            createTime: '2025-11-04 14:30:00',
            products: [
              { name: '商品A', specification: '规格1', quantity: 2, price: 1000, total: 2000 },
              { name: '商品B', specification: '规格2', quantity: 1, price: 3000, total: 3000 }
            ],
            amount: 5200,
            freight: 200,
            paymentStatus: 'pending',
            status: 'pendingReview'
          },
          {
            id: 2,
            orderNo: 'ORD202511040002',
            customer: {
              id: 2,
              name: '李四',
              contact: '李总',
              phone: '13900139000'
            },
            createTime: '2025-11-04 15:45:00',
            products: [
              { name: '商品C', specification: '规格3', quantity: 5, price: 500, total: 2500 },
              { name: '商品D', specification: '规格4', quantity: 3, price: 800, total: 2400 },
              { name: '商品E', specification: '规格5', quantity: 2, price: 1200, total: 2400 }
            ],
            amount: 7500,
            freight: 300,
            paymentStatus: 'paid',
            status: 'pendingShipment'
          },
          {
            id: 3,
            orderNo: 'ORD202511040003',
            customer: {
              id: 3,
              name: '王五',
              contact: '王主管',
              phone: '13700137000'
            },
            createTime: '2025-11-03 09:15:00',
            products: [
              { name: '商品A', specification: '规格1', quantity: 10, price: 1000, total: 10000 }
            ],
            amount: 10500,
            freight: 500,
            paymentStatus: 'overdue',
            status: 'pendingReview'
          }
        ],
        total: 3,
        page: 1,
        size: 20
      }
    }
    
    dataList.value = mockData.data.list
    pagination.total = mockData.data.total
    loading.value = false
  }, 500)
}

// 重置
const onReset = () => {
  Object.assign(searchForm, {
    status: [],
    dateRange: [],
    orderNo: '',
    customer: [],
    paymentMethod: [],
    productName: [],
    amountMin: null,
    amountMax: null
  })
  onSearch()
}

// 快捷筛选
const quickFilter = (type: string) => {
  // 重置搜索表单
  onReset()
  
  // 根据筛选类型设置相应的搜索条件
  switch (type) {
    case 'todayPending':
      // 设置时间范围为今天
      const today = new Date()
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0)
      const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59)
      searchForm.dateRange = [startOfDay, endOfDay]
      // 设置状态为待审核和待发货
      searchForm.status = ['pendingReview', 'pendingShipment']
      break
    case 'overdueUnpaid':
      // 设置支付状态为超期
      searchForm.paymentStatus = ['overdue']
      break
    case 'outOfStock':
      // 设置商品名称为库存不足的商品
      searchForm.productName = ['商品A', '商品B']
      break
  }
  
  // 执行搜索
  onSearch()
}

// 处理选择项变化
const handleSelectionChange = (selection: any[]) => {
  selectedRows.value = selection
}

// 处理分页大小变化
const handleSizeChange = (size: number) => {
  pagination.pageSize = size
  onSearch()
}

// 处理当前页码变化
const handleCurrentChange = (current: number) => {
  pagination.currentPage = current
  onSearch()
}

// 查看详情
const viewDetail = (row: any) => {
  ElMessage.success(`查看订单 ${row.orderNo} 详情`)
  // 这里可以跳转到订单详情页
}

// 审核订单
const approveOrder = (row: any) => {
  ElMessage.success(`审核通过订单 ${row.orderNo}`)
  // 这里可以调用后端接口审核订单
  row.status = 'reviewed'
}

// 驳回订单
const rejectOrder = (row: any) => {
  ElMessage.success(`驳回订单 ${row.orderNo}`)
  // 这里可以调用后端接口驳回订单
  row.status = 'cancelled'
}

// 发货
const shipOrder = (row: any) => {
  ElMessage.success(`发货订单 ${row.orderNo}`)
  // 这里可以调用后端接口发货
  row.status = 'shipped'
}

// 批量审核
const batchApprove = () => {
  ElMessage.success(`批量审核 ${selectedRows.value.length} 个订单`)
  // 这里可以调用后端接口批量审核订单
  selectedRows.value.forEach(row => {
    row.status = 'reviewed'
  })
  selectedRows.value = []
}

// 批量取消
const batchCancel = () => {
  ElMessage.success(`批量取消 ${selectedRows.value.length} 个订单`)
  // 这里可以调用后端接口批量取消订单
  selectedRows.value.forEach(row => {
    row.status = 'cancelled'
  })
  selectedRows.value = []
}

// 批量导出
const batchExport = () => {
  ElMessage.success(`批量导出 ${selectedRows.value.length} 个订单`)
  // 这里可以调用后端接口批量导出订单
}

// 显示商品详情
const showProductDetail = (row: any) => {
  currentOrderProducts.value = row.products
  productDetailVisible.value = true
}

// 格式化货币
const formatCurrency = (row: any, column: any, cellValue: number) => {
  return `¥${cellValue.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}

// 初始化
onMounted(() => {
  onSearch()
})
</script>

<style scoped>
.order-list-container {
  padding: 20px;
}

.filter-container {
  margin-bottom: 20px;
  padding: 20px;
  background-color: #f5f7fa;
  border-radius: 4px;
}

.quick-filter {
  margin-top: 15px;
}

.quick-filter .el-tag {
  margin-right: 10px;
  cursor: pointer;
}

.amount-separator {
  margin: 0 10px;
  color: #909399;
}

.bottom-operation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}

.order-no-link, .customer-link {
  color: #409eff;
  text-decoration: none;
}

.order-no-link:hover, .customer-link:hover {
  text-decoration: underline;
}

.amount-highlight {
  color: #f56c6c;
  font-weight: bold;
}

.status-container {
  position: relative;
}

.status-timeline {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  background-color: #fff;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  padding: 10px;
  z-index: 1000;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.status-container:hover .status-timeline {
  display: block;
}
</style>