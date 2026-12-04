import { all } from "@/lib/db";

export type FollowUp = {id: string; title: string; contact_id: string; action: string; due: string; path: string};
export async function followUps() {
  return all<FollowUp>(`
    SELECT * FROM (
      SELECT 'lead-' || d.id AS id, d.title, d.contact_id,
        'Reply to inquiry' AS action, datetime(d.created_at, '+1 day') AS due,
        '/admin/conversations?c=' || d.contact_id AS path
      FROM deals d JOIN stages s ON s.id=d.stage_id
      WHERE s.name='New Inquiry' AND NOT EXISTS (
        SELECT 1 FROM email_log e WHERE e.contact_id=d.contact_id AND e.direction='outbound'
        AND e.template_key='reply' AND e.status IN ('sent','dry_run') AND e.created_at >= d.created_at)
      UNION ALL
      SELECT 'estimate-' || e.id, e.title, e.contact_id, 'Follow up on estimate',
        datetime(COALESCE(e.sent_at,e.created_at), '+3 days'), '/admin/conversations?c=' || e.contact_id
      FROM estimates e JOIN deals d ON d.id=e.deal_id JOIN stages s ON s.id=d.stage_id
      WHERE e.status IN ('sent','viewed') AND s.kind!='lost'
        AND e.id=(SELECT newest.id FROM estimates newest WHERE newest.deal_id=e.deal_id
          AND newest.status IN ('sent','viewed','accepted') ORDER BY newest.created_at DESC,newest.id DESC LIMIT 1)
      UNION ALL
      SELECT 'contract-' || k.id, k.title, k.contact_id, 'Check unsigned contract',
        datetime(k.created_at, '+3 days'), '/admin/contracts/' || k.token
      FROM contracts k
      LEFT JOIN deals d ON d.id=k.deal_id
      LEFT JOIN stages s ON s.id=d.stage_id
      WHERE k.status IN ('sent','viewed') AND k.signed_at IS NULL AND COALESCE(s.kind,'open')!='lost'
        AND datetime(k.created_at,'+3 days')<=CURRENT_TIMESTAMP
        AND NOT EXISTS (SELECT 1 FROM contracts newer WHERE newer.deal_id=k.deal_id AND newer.created_at>k.created_at)
      UNION ALL
      SELECT 'questionnaire-' || q.id, d.title, q.contact_id, 'Check unanswered questionnaire',
        datetime(q.sent_at, '+' || COALESCE((SELECT value FROM settings WHERE key='questionnaire_reminder_days'),'7') || ' days'),
        '/admin/contacts/' || q.contact_id
      FROM questionnaires q JOIN deals d ON d.id=q.deal_id JOIN stages s ON s.id=d.stage_id
      WHERE q.sent_at IS NOT NULL AND q.submitted_at IS NULL AND s.kind!='lost'
        AND date(d.event_date)>=date('now')
        AND datetime(q.sent_at, '+' || COALESCE((SELECT value FROM settings WHERE key='questionnaire_reminder_days'),'7') || ' days')<=CURRENT_TIMESTAMP
      UNION ALL
      SELECT 'invoice-' || i.id, i.title, i.contact_id, 'Review overdue invoice',
        datetime(i.due_at), '/admin/invoices/' || i.id
      FROM invoices i WHERE i.status IN ('sent','open','overdue') AND datetime(i.due_at)<CURRENT_TIMESTAMP
    ) q WHERE due IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM settings WHERE key='followup-done:' || q.id)
    ORDER BY due ASC, id ASC
  `);
}
