import type { OrcaPlan } from "./orca";

export type PlanStatus = "draft" | "plan approved" | "ready for dev";

export type PlanRecord = OrcaPlan;

export function getPlanStatusLabel(status: PlanStatus): string {
	switch (status) {
		case "plan approved":
			return "Plan approved";
		case "ready for dev":
			return "Ready for dev";
		default:
			return "Draft";
	}
}

export function getPlanStatusClassName(status: PlanStatus): string {
	switch (status) {
		case "plan approved":
			return "plan-approved";
		case "ready for dev":
			return "ready-for-dev";
		default:
			return "draft";
	}
}
