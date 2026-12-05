import { handle } from "hono/aws-lambda"
import { createServiceApp } from "../../shared/http/create-app"
import { paymentsService } from "./index"

export const handler = handle(createServiceApp([paymentsService]))
