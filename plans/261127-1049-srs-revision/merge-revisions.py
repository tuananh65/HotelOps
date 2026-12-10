import json
from pathlib import Path

BASE = Path(__file__).resolve().parent
paragraphs = json.loads((BASE / 'paragraphs.json').read_text(encoding='utf-8'))
edits = {}
for name in ('uc-replacements.json', 'rules-replacements.json'):
    for edit in json.loads((BASE / name).read_text(encoding='utf-8-sig')):
        assert edit['old'] == paragraphs[edit['id']]['text'], edit['id']
        assert edit['id'] not in edits
        edits[edit['id']] = edit

def put(i, text, reason='Align summaries, permissions and cross-references with revised material lifecycle.'):
    edits[i] = dict(id=i, old=paragraphs[i]['text'], new=text, reason=reason)

put(326, paragraphs[326]['text'] + ' Revision 27/11/2026: automatic shifts; acceptance-time consumption; direct actual refill; scheduled returns; bounded legacy completion and integer counted supplies. This specification includes proposed repairs, not a declaration of implementation completion.')
put(401, 'Trigger: An eligible assigned Housekeeping Staff shift activates automatically, or the employee requests materials or a refill during scheduled hours.')
put(402, 'End condition: Actual issues and any unissued remainder are tracked; scheduled shift end returns remaining custody once and cancels pending refill. Previously started cleaning may finish afterward without further supply use.')
put(485, 'Room, turnover, assignee, time limit, due time, acceptance-time supply usage')
put(684, 'Employee, shift assignment, issued, used, returned and remaining quantities; historical reservations are retained for audit only')
put(2241, 'Creates and assigns a cleaning task with a time limit; supplies are validated and consumed on acceptance, not assignment.')
put(3444, 'POST-01: New cleaning acceptance uses the current room capacity and the shift configuration snapshot; already recorded usage keeps its original capacity and quantities unchanged.')
put(902, 'Creates a cleaning task and assigns an on-shift housekeeper with a time limit; the full room kit is deducted only at acceptance.')
put(910, 'Reassigns the same cleaning task, preserving posted supply use and releasing only historical reservations.')
put(914, 'Accepts and starts cleaning; full room-capacity supplies are consumed once at acceptance, with actual start time recorded separately.')
put(926, 'Submits cleaning with required completion photos for inspection, records task end time and preserves existing supply use without another deduction.')
put(1346, 'Automatically activates eligible assigned shifts and ends them at scheduled time; task time, including authorized cleaning overtime, remains separate.')
put(1386, 'Classifies items and assets into groups A, B and C; counted group A shift and per-guest quantities are positive integers.')
put(1394, 'Views issued, used, returned and remaining shift supplies; historical reservations remain identifiable without creating new holds.')
put(1398, 'Issues the complete initial amenities kit once at automatic shift activation, or records Short without issuing anything.')
put(1402, 'Requests refill directly from the Storekeeper, who confirms actual quantities; partial issue closes the request and retains the unissued remainder.')
put(1406, 'Automatically returns remaining shift custody once at scheduled end, cancels pending refill and closes the allocation.')
put(1446, 'Ends every role at scheduled time, including Housekeeping Staff; eligible already-started cleaning may continue without reopening the allocation.')
put(1474, 'Automatically handles a bounded cohort of started legacy tasks lacking usage evidence, recording an exception without manual reconciliation or fabricated stock.')
put(1642, 'No')
# Preserve the original row and its title while documenting that approval is retired.
put(1638, 'Approve (retired)')
put(1648, 'Confirm Actual Issue')
put(2477, 'Displays shift balances and ledger; staff request refill directly from the Storekeeper during scheduled hours.')
put(2501, 'Claims, releases and processes requests; supply refill uses actual Storekeeper-confirmed issue without supervisor approval.')

# Retain the existing UC title and numbering throughout, including TOC and mappings.
put(10089, paragraphs[10089]['text'])
put(12378, 'A user must have a currently eligible Working shift to accept or first start any work item. Only cleaning or rework validly started before scheduled end may continue, pause, resume, upload completion photos and complete afterward under GBR-189; all other work retains its normal shift checks. This exception grants no new acceptance, first Start or refill.')
put(12643, 'Every Working shift, including Housekeeping Staff, ends at its scheduled end. Return, pending-refill cancellation and allocation closure are atomic and idempotent per assignment (GBR-174). Isolate and retry a failed settlement without blocking independent shifts or granting write permission. Recheck server time, role and scope on each write: no new acceptance, first Start or refill after end. Only cleaning/rework validly started before end may continue, upload photos, complete, pause or resume, subject to assignee, workflow and single-open-interval checks. Overtime never reopens the allocation or charges a later shift.')
put(8454, '5.System activates the eligible shift and records the actual server activation time without backdating; Housekeeping Staff initial allocation follows UC-152.')
put(4542, 'PRE-02: The task started before policy activation, lacks USE and belongs to the finite legacy list recorded at cutover; new tasks and later additions are excluded.')
# Early end is a voluntary shortcut; the mandatory scheduled return is never blocked.
put(12568, 'At scheduled end, return all remaining shift custody exactly once, including historical fractions, cancel pending refill and close the allocation atomically; open work does not defer closure. Posted USE is not returned. Eligible already-started cleaning/rework may continue under GBR-189 without charging the next shift. Optional early end requires no open assigned work (submitted work is allowed); cancel unfulfilled refill and release historical holds during settlement, never fabricate USE.')
for i, edit in list(edits.items()):
    n = edit['new'].replace('authorized started work', 'authorized already-started cleaning/rework')
    n = n.replace('previously started authorized work', 'previously started authorized cleaning/rework')
    n = n.replace('Previously started authorized work', 'Previously started authorized cleaning/rework')
    edit['new'] = n

edits = {i:e for i,e in edits.items() if e['new'] != e['old']}
(BASE/'all-replacements.json').write_text(json.dumps(list(edits.values()),ensure_ascii=False,indent=2),encoding='utf-8')
(BASE/'revised-paragraphs.txt').write_text('\n'.join(f"{p['id']}: {edits.get(p['id'],{}).get('new',p['text'])}" for p in paragraphs),encoding='utf-8')
print('Replacements:', len(edits))
