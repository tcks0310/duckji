import type { ServiceDefinition } from "../../shared/http/service"
import { paymentsRoute } from "./routes"

// 덕지 결제 센터 서비스 (FirstPay KPN 연동 · DP 충전 · 사주 즉시 결제)
export const paymentsService: ServiceDefinition = {
  name: "payments",
  basePath: "/api/payments",
  needsDatabase: false,
  routes: paymentsRoute,
}
