import { defineFakeRoute } from "vite-plugin-fake-server/client";
import { faker } from "@faker-js/faker/locale/zh_CN";

// 生成模拟商品数据
const generateProducts = () => {
  const productCount = faker.datatype.number({ min: 1, max: 5 });
  const products = [];
  
  for (let i = 0; i < productCount; i++) {
    products.push({
      id: faker.datatype.uuid(),
      name: faker.commerce.productName(),
      specification: `${faker.datatype.number({ min: 1, max: 10 })}${faker.commerce.productMaterial()}`,
      price: faker.datatype.number({ min: 100, max: 10000 }),
      quantity: faker.datatype.number({ min: 1, max: 10 })
    });
  }
  
  return products;
};

// 生成模拟订单数据
const generateOrders = () => {
  const orders = [];
  const statuses = ["待审核", "已审核", "待发货", "已发货", "已完成", "已取消", "异常"];
  const paymentStatuses = ["待支付", "已支付", "超期"];
  
  for (let i = 0; i < 100; i++) {
    const products = generateProducts();
    const totalAmount = products.reduce((sum, product) => sum + product.price * product.quantity, 0);
    const shippingFee = faker.datatype.number({ min: 0, max: 500 });
    const grandTotal = totalAmount + shippingFee;
    
    orders.push({
      id: faker.datatype.uuid(),
      orderNo: `ORD${faker.datatype.number({ min: 1000000, max: 9999999 })}`,
      customer: {
        id: faker.datatype.uuid(),
        name: faker.company.name(),
        contact: `${faker.name.lastName()}${faker.name.firstName()} ${faker.phone.number()}`
      },
      orderTime: faker.date.recent(30).toISOString(),
      products,
      totalAmount,
      shippingFee,
      grandTotal,
      status: statuses[faker.datatype.number({ min: 0, max: statuses.length - 1 })],
      paymentStatus: paymentStatuses[faker.datatype.number({ min: 0, max: paymentStatuses.length - 1 })],
      createdAt: faker.date.recent(30).toISOString(),
      updatedAt: faker.date.recent(15).toISOString()
    });
  }
  
  return orders;
};

// 模拟订单列表API接口
export default defineFakeRoute([
  {
    url: "/api/orders",
    method: "get",
    response: ({ query }) => {
      const orders = generateOrders();
      const page = parseInt(query.page || "1");
      const pageSize = parseInt(query.pageSize || "20");
      const startIndex = (page - 1) * pageSize;
      const endIndex = startIndex + pageSize;
      const paginatedOrders = orders.slice(startIndex, endIndex);
      
      return {
        success: true,
        data: {
          list: paginatedOrders,
          total: orders.length,
          page,
          pageSize
        }
      };
    }
  }
]);