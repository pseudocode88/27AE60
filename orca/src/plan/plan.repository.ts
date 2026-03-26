import { withPlansDb } from "./plan.db.js";
import { PlanServiceError } from "./plan.errors.js";
import type {
	PlanConversationMessage,
	PlanDocument,
	PlanIndexRow,
	PlanSectionKey,
	PlanStatus,
	UpdatePlanDocumentInput
} from "./plan.types.js";

function getPlanByPublicIdOrThrow(projectId: string, publicPlanId: string): PlanIndexRow {
	return withPlansDb(projectId, (db) => {
		const plan = db
			.prepare(
				`
        SELECT id, plan_id, name, status, created_on, modified_on
        FROM plan_index
        WHERE plan_id = ?
        LIMIT 1
        `
			)
			.get(publicPlanId) as PlanIndexRow | undefined;

		if (!plan) {
			throw new PlanServiceError(404, "Plan not found");
		}

		return plan;
	});
}

export function insertPlan(projectId: string, input: {
	name: string;
	createdOn: string;
}): PlanIndexRow {
	return withPlansDb(projectId, (db) => {
		const insertPlanStatement = db.prepare(
			`
      INSERT INTO plan_index (name, status, created_on, modified_on)
      VALUES (?, 'draft', ?, ?)
      `
		);
		const updatePlanIdStatement = db.prepare(
			"UPDATE plan_index SET plan_id = ?, modified_on = ? WHERE id = ?"
		);
		const insertDocumentStatement = db.prepare(
			`
      INSERT INTO plan_document (
        plan_id,
        goal,
        scope,
        features,
        technical,
        acceptance,
        tickets,
        assignee,
        reviewer,
        supersedes
      )
      VALUES (?, '', '', '', '', '', '', '', '', NULL)
      `
		);
		const selectPlanStatement = db.prepare(
			`
      SELECT id, plan_id, name, status, created_on, modified_on
      FROM plan_index
      WHERE id = ?
      `
		);

		const tx = db.transaction(() => {
			const result = insertPlanStatement.run(input.name, input.createdOn, input.createdOn);
			const numericId = Number(result.lastInsertRowid);
			const publicPlanId = `PL${numericId}`;

			updatePlanIdStatement.run(publicPlanId, input.createdOn, numericId);
			insertDocumentStatement.run(numericId);

			return selectPlanStatement.get(numericId) as PlanIndexRow;
		});

		return tx();
	});
}

export function listPlans(projectId: string): PlanIndexRow[] {
	return withPlansDb(projectId, (db) =>
		db
			.prepare(
				`
        SELECT id, plan_id, name, status, created_on, modified_on
        FROM plan_index
        ORDER BY id ASC
        `
			)
			.all() as PlanIndexRow[]
	);
}

export function getPlanDocument(projectId: string, publicPlanId: string): PlanDocument {
	const plan = getPlanByPublicIdOrThrow(projectId, publicPlanId);

	return withPlansDb(projectId, (db) => {
		const document = db
			.prepare(
			`
        SELECT
          id,
          plan_id,
          goal,
          scope,
          features,
          technical,
          acceptance,
          tickets,
          assignee,
          reviewer,
          supersedes
        FROM plan_document
        WHERE plan_id = ?
        LIMIT 1
        `
			)
			.get(plan.id) as PlanDocument | undefined;

		if (!document) {
			throw new PlanServiceError(404, "Plan document not found");
		}

		return document;
	});
}

export function getPlanSection(
	projectId: string,
	publicPlanId: string,
	sectionKey: PlanSectionKey
): { plan_id: string; section_id: PlanSectionKey; content: string } {
	const document = getPlanDocument(projectId, publicPlanId);

	return {
		plan_id: publicPlanId,
		section_id: sectionKey,
		content: document[sectionKey]
	};
}

export function updatePlanStatus(
	projectId: string,
	publicPlanId: string,
	status: PlanStatus,
	modifiedOn: string
): PlanIndexRow {
	return withPlansDb(projectId, (db) => {
		const selectPlanStatement = db.prepare(
			`
      SELECT id, plan_id, name, status, created_on, modified_on
      FROM plan_index
      WHERE plan_id = ?
      LIMIT 1
      `
		);
		const updateStatusStatement = db.prepare(
			"UPDATE plan_index SET status = ?, modified_on = ? WHERE id = ?"
		);

		const tx = db.transaction(() => {
			const plan = selectPlanStatement.get(publicPlanId) as PlanIndexRow | undefined;

			if (!plan) {
				throw new PlanServiceError(404, "Plan not found");
			}

			updateStatusStatement.run(status, modifiedOn, plan.id);
			return selectPlanStatement.get(publicPlanId) as PlanIndexRow;
		});

		return tx();
	});
}

export function listConversationHistory(
	projectId: string,
	publicPlanId: string,
	sortOrder: "ASC" | "DESC"
): PlanConversationMessage[] {
	const plan = getPlanByPublicIdOrThrow(projectId, publicPlanId);

	return withPlansDb(projectId, (db) =>
		db
			.prepare(
				`
        SELECT id, plan_id, message, "from", created_on
        FROM plan_conversation_history
        WHERE plan_id = ?
        ORDER BY created_on ${sortOrder}, id ${sortOrder}
        `
			)
			.all(plan.id) as PlanConversationMessage[]
	);
}

export function insertConversationMessage(
	projectId: string,
	publicPlanId: string,
	input: {
		message: string;
		from: PlanConversationMessage["from"];
		createdOn: string;
	}
): PlanConversationMessage {
	return withPlansDb(projectId, (db) => {
		const selectPlanStatement = db.prepare(
			`
      SELECT id, plan_id, name, status, created_on, modified_on
      FROM plan_index
      WHERE plan_id = ?
      LIMIT 1
      `
		);
		const insertMessageStatement = db.prepare(
			`
      INSERT INTO plan_conversation_history (plan_id, message, "from", created_on)
      VALUES (?, ?, ?, ?)
      `
		);
		const selectMessageStatement = db.prepare(
			`
      SELECT id, plan_id, message, "from", created_on
      FROM plan_conversation_history
      WHERE id = ?
      LIMIT 1
      `
		);

		const tx = db.transaction(() => {
			const plan = selectPlanStatement.get(publicPlanId) as PlanIndexRow | undefined;

			if (!plan) {
				throw new PlanServiceError(404, "Plan not found");
			}

			const result = insertMessageStatement.run(
				plan.id,
				input.message,
				input.from,
				input.createdOn
			);
			const messageId = Number(result.lastInsertRowid);
			return selectMessageStatement.get(messageId) as PlanConversationMessage;
		});

		return tx();
	});
}

export function updatePlanDocument(
	projectId: string,
	publicPlanId: string,
	input: UpdatePlanDocumentInput,
	modifiedOn: string
): PlanDocument {
	return withPlansDb(projectId, (db) => {
		const selectPlanStatement = db.prepare(
			`
      SELECT id, plan_id, name, status, created_on, modified_on
      FROM plan_index
      WHERE plan_id = ?
      LIMIT 1
      `
		);
		const selectDocumentStatement = db.prepare(
			`
      SELECT
        id,
        plan_id,
        goal,
        scope,
        features,
        technical,
        acceptance,
        tickets,
        assignee,
        reviewer,
        supersedes
      FROM plan_document
      WHERE plan_id = ?
      LIMIT 1
      `
		);

		const tx = db.transaction(() => {
			const plan = selectPlanStatement.get(publicPlanId) as PlanIndexRow | undefined;

			if (!plan) {
				throw new PlanServiceError(404, "Plan not found");
			}

			if (input.supersedes !== undefined && input.supersedes !== null) {
				const supersedesExists = db
					.prepare("SELECT id FROM plan_index WHERE id = ? LIMIT 1")
					.get(input.supersedes);

				if (!supersedesExists) {
					throw new PlanServiceError(400, "supersedes references a missing plan");
				}
			}

			const fields = Object.keys(input) as Array<keyof UpdatePlanDocumentInput>;
			const assignments = fields.map((field) => `${field} = ?`).join(", ");
			const values = fields.map((field) => input[field]);

			db.prepare(`UPDATE plan_document SET ${assignments} WHERE plan_id = ?`).run(
				...values,
				plan.id
			);
			db.prepare("UPDATE plan_index SET modified_on = ? WHERE id = ?").run(modifiedOn, plan.id);

			const document = selectDocumentStatement.get(plan.id) as PlanDocument | undefined;

			if (!document) {
				throw new PlanServiceError(404, "Plan document not found");
			}

			return document;
		});

		return tx();
	});
}
