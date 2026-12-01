# Testing Map Improvements

## Quick Visual Tests (No Build Required)

### Test 1: Map is Bright and Readable
1. Open the app in a browser
2. **Expected**: Map tiles are colorful (soft greens, blues, creams)
3. **Expected**: No gray/dim overlay
4. **Expected**: Parks are light green, water is light blue, roads are white/cream

### Test 2: Route Line is Visible
1. Set your location (or allow geolocation)
2. Search for a shoe/store
3. Click a result pin to show the route
4. **Expected**: Route line is bright orange (#F97316) with white outline
5. **Expected**: Route stands out clearly against the map

### Test 3: Modal Backdrop is Light
1. Click "Set Location" pill in top bar
2. **Expected**: Background darkens to subtle slate (not heavy black)
3. **Expected**: Map is still visible through the light backdrop

---

## Location Search Tests

### Test 4: Instant Cebu Gazetteer Results
1. Click "Set Location"
2. Type "sm" (lowercase, 2 characters)
3. **Expected**: "SM City Cebu" and "SM Seaside City Cebu" appear INSTANTLY (0ms)
4. **Expected**: Both show distance badges if location allowed

### Test 5: Cebu-First Ranking
1. Type "colon"
2. **Expected**: "Colon Street, Cebu City" appears first (instant)
3. **Expected**: Any other "Colon" results appear below (after 280ms)

### Test 6: Philippines Search
1. Type "bgc" or "makati"
2. **Expected**: Results appear in "Rest of Philippines" section
3. **Expected**: Shows full address (e.g., "BGC, Taguig, Metro Manila")

### Test 7: Worldwide Search
1. Type "tokyo" or "new york"
2. **Expected**: Results appear in "Other Places" section
3. **Expected**: Shows full address (e.g., "Tokyo, Japan")

### Test 8: Coordinates Input
1. Type "10.3157, 123.8854"
2. **Expected**: Result shows "10.31570, 123.88540 (Coordinates)"
3. **Expected**: Clicking it sets that exact location

### Test 9: Recent Searches
1. Search and select "SM City Cebu"
2. Close and reopen the location modal
3. **Expected**: "SM City Cebu" appears in "Recent" section
4. **Expected**: Shows clock icon and distance badge

### Test 10: Use Current Location
1. Click "Set Location"
2. **Expected**: "Use my current location" button at top (if geolocation allowed)
3. **Expected**: Shows navigation icon
4. Click it → **Expected**: Map centers on your location, pill shows neighborhood name

### Test 11: Keyboard Navigation
1. Click "Set Location"
2. Type "sm"
3. Press ↓ (arrow down) → **Expected**: First result highlights (orange tint)
4. Press ↓ again → **Expected**: Second result highlights
5. Press Enter → **Expected**: Location selected, modal closes
6. Reopen modal, press Escape → **Expected**: Modal closes

### Test 12: Distance Badges
1. Allow geolocation
2. Search "ayala"
3. **Expected**: Each result shows distance (e.g., "2.1 km", "450 m")
4. **Expected**: Cebu results have green distance text
5. **Expected**: Non-Cebu results have gray distance text

### Test 13: Empty State
1. Type "xyz123abc"
2. Wait 500ms
3. **Expected**: "No locations found" message
4. **Expected**: Helper text: "Try a different search or enter coordinates"

### Test 14: Loading State
1. Type "manila" (or any slow search)
2. **Expected**: Spinner icon in search box (right side)
3. **Expected**: 4 shimmer skeleton placeholders appear
4. **Expected**: Skeletons disappear when results load

---

## Geolocation Tests

### Test 15: Permission Allowed
1. Refresh page, click "Allow Location" (or allow via browser prompt)
2. **Expected**: Map centers on your location
3. **Expected**: Blue dot with pulsing ring appears
4. **Expected**: Location pill shows neighborhood name (e.g., "Mambaling")
5. **Expected**: Toast shows "Centered on your location (±X m)"

### Test 16: Permission Denied
1. Refresh page, block location permission
2. **Expected**: Map centers on Cebu City center (10.3157, 123.8854)
3. **Expected**: Location pill shows "Set Location"
4. **Expected**: Search still works (no distance badges)

### Test 17: Reverse Geocoding
1. Allow geolocation
2. Wait for map to center
3. **Expected**: Location pill updates from "Set Location" to neighborhood name
4. **Expected**: Name is specific (e.g., "Banilad", "Lahug", "Mambaling")

---

## Edge Cases

### Test 18: Very Long Place Names
1. Search "university of the philippines cebu"
2. **Expected**: Result name truncates with "..." if too long
3. **Expected**: Full name visible on hover/focus

### Test 19: Special Characters
1. Type "santo niño" (with ñ)
2. **Expected**: "Basilica del Santo Niño" appears (fuzzy match)

### Test 20: Multiple Words
1. Type "it park"
2. **Expected**: "IT Park, Cebu City" appears (word boundary match)

### Test 21: Offline Mode
1. Disconnect internet
2. Type "sm"
3. **Expected**: Local gazetteer results still appear instantly
4. **Expected**: Network results don't load (no error shown)

### Test 22: Stale Request Cancellation
1. Type "manila"
2. Quickly type "tok" (changing to "tok" before "manila" results load)
3. **Expected**: "manila" results never appear
4. **Expected**: Only "Tokyo" results show (stale request aborted)

---

## Accessibility Tests

### Test 23: Focus Indicators
1. Tab through location search inputs and buttons
2. **Expected**: Visible orange focus ring on each element

### Test 24: Touch Targets (Mobile)
1. Open on mobile device
2. **Expected**: All buttons are at least 44×44 pixels
3. **Expected**: Easy to tap without mis-clicking

### Test 25: Screen Reader (Optional)
1. Enable screen reader (VoiceOver, NVDA, JAWS)
2. **Expected**: "Use my current location" button announces correctly
3. **Expected**: Each result announces place name and distance

---

## Performance Tests

### Test 26: Instant Local Results
1. Type "sm"
2. **Expected**: Results appear in <10ms (effectively instant)
3. **Expected**: No loading spinner for local gazetteer

### Test 27: Debounced Network Calls
1. Type "manilaqwerty" character by character
2. **Expected**: Only ONE network request fires (280ms after last keystroke)
3. **Expected**: No spinner/request for each character

---

## API Key Tests (Optional)

### Test 28: Without LocationIQ Key (Default)
1. Remove `VITE_LOCATIONIQ_API_KEY` from `.env`
2. Search "cebu"
3. **Expected**: Results load via Photon (Komoot)
4. **Expected**: No errors in console

### Test 29: With LocationIQ Key
1. Add `VITE_LOCATIONIQ_API_KEY=your_key_here` to `.env`
2. Rebuild app (`npm run build`)
3. Search "cebu"
4. **Expected**: Results load via LocationIQ
5. **Expected**: Better accuracy for Philippines addresses

---

## Browser Compatibility Tests

### Test 30: Chrome/Edge
- **Expected**: All features work

### Test 31: Firefox
- **Expected**: All features work

### Test 32: Safari (iOS)
- **Expected**: All features work
- **Expected**: Geolocation requires HTTPS or localhost

---

## Regression Tests (Ensure No Features Broken)

### Test 33: Shop Search Still Works
1. Type "nike" in top search bar (not location search)
2. **Expected**: Shop results appear on map
3. **Expected**: Clicking a shop shows route and details

### Test 34: Shop Card Still Works
1. Search for a shop, click a marker
2. **Expected**: Shop detail card appears at bottom
3. **Expected**: Travel mode selector works
4. **Expected**: Pin/Save/Comment buttons work

### Test 35: Authentication Still Works
1. Click "Log in" button
2. **Expected**: Auth panel slides in from right
3. **Expected**: Sign in/Sign up works

### Test 36: Pinned Destination Still Works
1. Search a shop, click marker, click "Pin this Location"
2. **Expected**: Route stays on map
3. **Expected**: Pinned mini-card appears at bottom

---

## Success Criteria

✅ All 36 tests pass
✅ Zero console errors
✅ Zero TypeScript errors
✅ Map is bright and readable
✅ Location search is fast and accurate
✅ Cebu results always appear first
✅ No features broken

---

## Automated Tests (For Developers)

```bash
# Type check
npm run build

# Should output:
# ✓ built in ~2s
# (!) Some chunks are larger than 500 kB... [expected warning]
# Exit Code: 0

# No TypeScript errors = SUCCESS
```

---

**End of Test Guide**
