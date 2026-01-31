# Logsy UI Redesign - Quick Start Guide

## 🚀 Getting Started

### Start Development Server
```bash
cd /home/vanilla/laboratorio/target/logsy/mini-logistics-app
npm run dev
```
**Access at**: http://localhost:5173/

### Build for Production
```bash
npm run build
npm run preview  # Preview production build
```

---

## 🧪 Testing Checklist

### Navigation Testing
- [ ] **Desktop**: Sidebar appears on left (>768px)
- [ ] **Mobile**: Bottom tab navigation appears (<768px)
- [ ] All navigation items clickable
- [ ] Active nav item highlighted
- [ ] User menu dropdown works
- [ ] Logout functionality works

### Page Testing

#### Home Dashboard
- [ ] KPI cards display correctly (Admin view)
- [ ] Charts render without errors
- [ ] Responsive at all breakpoints
- [ ] Quick action cards are clickable

#### Vehicles Page
- [ ] Vehicle grid displays cards
- [ ] Search filter works
- [ ] Status filter works
- [ ] Export CSV button works
- [ ] Click on card navigates to /vehicles/{plate}

#### Vehicle Detail
- [ ] QR code displays correctly
- [ ] All 4 tabs accessible: Info, Documenti, Metriche, Manutenzione
- [ ] Charts display in Metriche tab
- [ ] Back button returns to vehicles list

#### Employees Page
- [ ] Employee grid displays cards
- [ ] Search filter works
- [ ] Role filter works
- [ ] Export CSV button works
- [ ] Click on card navigates to /employees/{id}

#### Employee Detail
- [ ] Avatar and info display
- [ ] All 4 tabs accessible: Profilo, Documenti, Veicoli, Storico
- [ ] Chart displays in Storico tab
- [ ] Timeline displays in Storico tab

#### Report Page
- [ ] All 6 charts render correctly
- [ ] KPI cards display values
- [ ] Date range filters functional
- [ ] Data table displays
- [ ] Export buttons functional

#### Route Detail
- [ ] Route ID and status display
- [ ] Progress bar shows correct percentage
- [ ] Timeline displays all deliveries
- [ ] Colored status dots visible (green/blue/gray)
- [ ] Cards are expandable/collapsible
- [ ] Expanded cards show details

### Responsive Design
- [ ] Test at mobile (375px)
- [ ] Test at tablet (768px)
- [ ] Test at desktop (1920px)
- [ ] Check text readability at all sizes
- [ ] Check touch targets (min 44px)
- [ ] Verify no horizontal scrolling

### Accessibility
- [ ] Tab through navigation with keyboard
- [ ] Test screen reader (if available)
- [ ] Check focus states visible
- [ ] Verify color contrast (WCAG AA)
- [ ] Test without mouse navigation

### Browser Compatibility
- [ ] Chrome/Edge (Chromium)
- [ ] Firefox
- [ ] Safari
- [ ] Mobile browsers (Safari iOS, Chrome Android)

---

## 🐛 Troubleshooting

### Dev Server Won't Start
```bash
# Kill any existing process
pkill -f "npm run dev"
# Or on port 5173
npx kill-port 5173
# Then restart
npm run dev
```

### Dependencies Issue
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install --legacy-peer-deps
```

### Build Fails
```bash
# Check for syntax errors
npm run build

# If still failing, check specific file
node -c src/pages/Home.jsx
```

### Pages Not Loading
1. Check browser console for errors (F12)
2. Verify route exists in main.jsx
3. Check component imports are correct
4. Clear browser cache (Ctrl+Shift+Delete)

---

## 🔐 Testing Authentication

### Login Flow (if backend available)
1. Navigate to http://localhost:5173/login
2. Enter credentials
3. Redirected to /
4. Check localStorage for token
5. User name appears in navbar

### Test Protected Routes
- Try accessing /vehicles without login → should redirect to /login
- Login, then access /vehicles → should load normally
- Logout, try accessing /vehicles → should redirect to /login

---

## 📊 Testing Data

### Mock Data Available In
- Home.jsx: KPI cards and charts
- Vehicles.jsx: Vehicle listing (mock data in component)
- Report.jsx: Analytics charts (mock data)
- EmployeeDetail.jsx: Document list, vehicle list, history
- VehicleDetail.jsx: Metrics, maintenance list, documents
- RouteDetail.jsx: Delivery timeline with 5 mock deliveries

### To Add More Mock Data
Edit the component file and update the mock data object at the top of the component.

---

## 📱 Mobile Testing

### Recommended Tools
1. **Firefox DevTools**: Ctrl+Shift+M (or Cmd+Shift+M)
2. **Chrome DevTools**: F12, click device toggle
3. **Physical device**: Use network IP from dev server output

### Test Dimensions
- iPhone SE (375x667)
- iPhone 12 (390x844)
- iPad Mini (768x1024)
- Android Phone (360x800)

---

## 🎨 Styling Verification

### Check Color Palette
Open DevTools Inspector and search for these CSS variables:
```css
--primary-dark: #0f172a
--primary-olive: #4f6c3f
--primary-orange: #ea580c
--success: #10b981
--warning: #f59e0b
--error: #ef4444
--info: #3b82f6
```

### Check Badges
```html
<span class="badge">Default</span>
<span class="badge badge-success">Success</span>
<span class="badge badge-warning">Warning</span>
<span class="badge badge-error">Error</span>
<span class="badge badge-info">Info</span>
```

---

## 🔗 Navigation Map

```
/login
├── (Public - No auth required)
│
/ (Home Dashboard)
├── /vehicles (Admin/Dispatcher)
│   └── /vehicles/:plate (Admin/Dispatcher)
├── /employees (Admin)
│   └── /employees/:id (All authenticated)
├── /warehouse (Admin/Dispatcher)
├── /routes (Admin/Dispatcher)
│   └── /routes/:id (Admin/Dispatcher/Driver)
├── /reports (Admin/Dispatcher)
├── /my-deliveries (Driver)
└── /users (Admin)
```

---

## 📈 Performance Testing

### Build Size
```bash
npm run build
# Check dist/ folder size
du -sh dist/
# Should be under 1MB gzipped
```

### Page Load Time
1. Open DevTools (F12)
2. Go to Network tab
3. Reload page (Ctrl+R)
4. Check load time in Network tab
5. Should load in <2 seconds

### Component Performance
1. Open React DevTools (browser extension)
2. Go to Profiler tab
3. Record interaction
4. Check component render times
5. Identify slow components (if any)

---

## 🚢 Deployment Checklist

### Before Production Deploy
- [ ] All tests passing
- [ ] No console errors in DevTools
- [ ] Build succeeds: `npm run build`
- [ ] Pages load without errors
- [ ] Navigation works on all routes
- [ ] Responsive design verified
- [ ] API endpoints configured correctly
- [ ] Environment variables set (.env)

### Docker Deployment
```bash
cd /home/vanilla/laboratorio/target/logsy

# Setup database (if not done)
./auth-api/scripts/setup-db.sh

# Start services
docker compose down  # Stop if running
docker compose up --build

# Access at http://localhost:3000
```

### Environment Variables
Create `.env.local` in project root:
```
VITE_API_URL=http://localhost:3000
```

---

## 📝 Development Tips

### Hot Module Replacement (HMR)
- Save file to see instant updates
- No need to refresh browser
- State is preserved during updates

### Debugging
```javascript
// Add console logs
console.log("Debug:", variable);

// Use debugger in code
debugger;  // Pauses in DevTools

// DevTools Breakpoints
// Open Sources tab → click line number
```

### Testing with Real Data
1. Ensure backend API is running on http://localhost:3000
2. Login with real credentials
3. API calls fetch real data
4. Check Network tab in DevTools to see API responses

### Adding New Features
1. Create new page in `src/pages/NewPage.jsx`
2. Import in `src/main.jsx`
3. Add route to Routes component
4. Add navigation item in Navbar.jsx
5. Test navigation and rendering

---

## 🎯 User Flows to Test

### Admin User Flow
1. Login as admin
2. See full navigation
3. Access vehicles, employees, reports
4. View analytics dashboard
5. Create/edit users

### Driver User Flow
1. Login as driver
2. See limited navigation (Home, My Deliveries)
3. View assigned deliveries
4. Access route details
5. Cannot access admin pages

### Warehouse User Flow
1. Login as warehouse
2. See warehouse navigation
3. Access warehouse/parcels
4. Cannot access driver routes
5. Limited admin access

---

## 🆘 Support Resources

### File Locations
- **Pages**: `src/pages/`
- **Components**: `src/components/`
- **Styles**: `src/index.css`
- **Routes**: `src/main.jsx`
- **Utilities**: `src/utils/`

### Documentation Files
- `UI_REDESIGN_COMPLETE.md` - Detailed implementation overview
- `IMPLEMENTATION_COMPLETE.md` - Architecture and patterns
- `README.md` - Backend setup instructions
- `PRODUCTION.md` - Production deployment guide

### Getting Help
1. Check browser DevTools (F12) for console errors
2. Review component code in `src/pages/`
3. Check route configuration in `src/main.jsx`
4. Review CSS in `src/index.css`
5. Check API integration in component lifecycle

---

## ✅ Final Verification

Run this command to verify everything is working:
```bash
cd /home/vanilla/laboratorio/target/logsy/mini-logistics-app
npm run build 2>&1 | tail -5
```

Expected output:
```
✓ built in X.XXs
dist/index.html
dist/assets/index-*.css
dist/assets/index-*.js
```

---

**Happy Testing! 🚀**

For questions or issues, refer to the detailed documentation files included in the project.
