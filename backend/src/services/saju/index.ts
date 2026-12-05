import type { ServiceDefinition } from "../../shared/http/service"
import { sajuRoute } from "./routes"

// 덕지 사주 서비스 (덕냥이 AI 사주 풀이 · 운명 치트키 9 정통 명리 API)
export const sajuService: ServiceDefinition = {
  name: "saju",
  basePath: "/api/saju",
  needsDatabase: false,
  routes: sajuRoute,
}
