import type { ServiceDefinition } from "../../shared/http/service"
import { classesRoute } from "./routes"

// 모강(모두의 강의) 서비스: 공간대여 & 클래스 개설·수강결제·수수료 12% 정산
export const classesService: ServiceDefinition = {
  name: "classes",
  basePath: "/api/classes",
  needsDatabase: false,
  routes: classesRoute,
}
