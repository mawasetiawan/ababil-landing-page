"""Roundbox animation catalog adapter for Blender Bridge (integration helper)."""
import json
import re
import urllib.request

CATALOG_URL = "https://raw.githubusercontent.com/mawasetiawan/roundbox-office-party/main/assets/characters/catalog.json"
SLOT_SCHEMA = "roundbox.animation-catalog/1"
_ID = re.compile(r"^[a-z][a-z0-9_]{0,47}$")
_slots = ()
_enum_items = ()

def parse_catalog(data):
    if not isinstance(data, dict) or data.get("animationSlotSchema") != SLOT_SCHEMA:
        raise ValueError("Unsupported Roundbox animation catalog")
    rows = data.get("animationSlots")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 128:
        raise ValueError("Invalid animation slot list")
    seen, result = set(), []
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("Invalid slot entry")
        slot = row.get("id")
        if not isinstance(slot, str) or not _ID.fullmatch(slot) or slot in seen:
            raise ValueError("Invalid/duplicate animation slot")
        seen.add(slot)
        mode = row.get("mode", "once")
        if mode not in ("loop", "once", "hold"):
            raise ValueError("Invalid playback mode")
        result.append(dict(id=slot, label=str(row.get("label") or slot),
                           event=str(row.get("event") or slot), mode=mode,
                           order=row.get("order")))
    return tuple(result)

def refresh_catalog(timeout=8):
    """Call from an explicit Refresh action, not on every UI draw.
    If fetching fails, the previous good list remains in memory.
    """
    global _slots, _enum_items
    req = urllib.request.Request(CATALOG_URL, headers={
        "Accept": "application/json", "Cache-Control": "no-cache",
        "User-Agent": "Roundbox-Blender-Bridge"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        body = response.read(256 * 1024 + 1)
    if len(body) > 256 * 1024:
        raise ValueError("Catalog too large")
    slots = parse_catalog(json.loads(body))
    items = tuple((s["id"], s["label"], s["event"] + " / " + s["mode"]) for s in slots)
    _slots, _enum_items = slots, items
    return slots

def enum_items(_self=None, _context=None):
    """Blender EnumProperty items callback. Retain strings for Blender."""
    return _enum_items

def slot_paths(slot):
    """Use these for existing GLB publishing and slot assignment."""
    if slot not in {s["id"] for s in _slots}:
        raise ValueError("Unknown slot; refresh the catalog")
    return ("assets/library/model/animation." + slot + "/",
            "assets/characters/animations/" + slot + ".json")
