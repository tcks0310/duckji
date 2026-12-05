import { handle } from "hono/aws-lambda"
import { createServiceApp } from "../../shared/http/create-app"
import { classesService } from "./index"

export const handler = handle(createServiceApp([classesService]))
