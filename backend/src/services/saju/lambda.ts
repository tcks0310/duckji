import { handle } from "hono/aws-lambda"
import { createServiceApp } from "../../shared/http/create-app"
import { sajuService } from "./index"

export const handler = handle(createServiceApp([sajuService]))
