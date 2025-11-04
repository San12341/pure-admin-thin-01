const Layout = () => import("@/layout/index.vue");

export default {
  path: "/order",
  name: "Order",
  component: Layout,
  redirect: "/order/list",
  meta: {
    icon: "ep:shopping-cart",
    title: "订单管理",
    rank: 5
  },
  children: [
    {
      path: "/order/list",
      name: "OrderList",
      component: () => import("@/views/order/list.vue"),
      meta: {
        title: "订单列表",
        showLink: true
      }
    }
  ]
} satisfies RouteConfigsTable;