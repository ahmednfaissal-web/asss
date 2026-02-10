document.addEventListener('DOMContentLoaded', () => {
    // --- Protocol Check ---
    if (window.location.protocol === 'file:') {
        const warningDiv = document.createElement('div');
        warningDiv.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            background: #ffc107;
            color: #000;
            text-align: center;
            padding: 1rem;
            z-index: 10000;
            font-weight: bold;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        `;
        warningDiv.innerHTML = `
            ⚠️ Warning: You are opening this page via file:// protocol. 
            API features will NOT work. Please use 
            <a href="http://localhost:8000" style="color: #0056b3; text-decoration: underline;">http://localhost:8000</a> 
            to access the full functionality.
        `;
        document.body.prepend(warningDiv);
        console.warn("Detected file:// protocol. API requests will likely fail.");
    }
    // --- Global Elements ---
    const modal = document.getElementById('login-modal');
    const subModal = document.getElementById('subscribe-modal');
    const mainContent = document.getElementById('main-content'); // Container

    const btnModalLogin = document.getElementById('modal-login-btn');
    const btnModalSubscribe = document.getElementById('modal-subscribe-btn');
    const btnCloseSub = document.getElementById('modal-close-sub-btn');

    const btnNavLogin = document.getElementById('btn-login-nav');
    // const btnNavSubscribe = document.getElementById('btn-subscribe-nav'); // Not in HTML currently?
    const btnNavLogout = document.getElementById('btn-logout-nav');
    const btnNavOrganizer = document.getElementById('btn-organizer-nav');
    const btnNavPay = document.getElementById('btn-pay-nav');
    const btnNavScanQR = document.getElementById('btn-scan-qr-nav');
    const btnNavPersonalQR = document.getElementById('btn-personal-qr-nav');
    const btnNavNotification = document.getElementById('btn-notification-nav');

    const hamburger = document.getElementById('hamburger');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileScanQRLink = document.getElementById('mobile-scan-qr-link');
    const mobilePersonalQRLink = document.getElementById('mobile-personal-qr-link');

    // --- State ---
    let isOrganizer = !!localStorage.getItem('organizerName');
    let currentStudentCode = localStorage.getItem('studentCode') || ''; // Store the searched code to reload if needed

    // --- Auth Logic ---
    function updateAuthState() {
        const isLoggedIn = localStorage.getItem('isAuth') === 'true';
        const permissions = JSON.parse(localStorage.getItem('permissions') || '{}');
        const organizerEmail = localStorage.getItem('organizerEmail');
        isOrganizer = !!localStorage.getItem('organizerName');

        if (!isLoggedIn) {
            // NOT LOGGED IN
            modal.classList.remove('hidden');
            if (mainContent) mainContent.style.display = 'none';

            btnNavLogin.classList.remove('hidden');
            if (btnNavOrganizer) btnNavOrganizer.classList.remove('hidden');
            if (btnNavPay) btnNavPay.classList.add('hidden');
            if (btnNavNotification) btnNavNotification.classList.add('hidden');
            btnNavLogout.classList.add('hidden');
        } else {
            // LOGGED IN
            modal.classList.add('hidden');
            if (subModal) subModal.classList.add('hidden');
            if (mainContent) mainContent.style.display = 'block';

            btnNavLogin.classList.add('hidden');
            if (btnNavOrganizer) btnNavOrganizer.classList.remove('hidden');

            // Pay and Scan buttons only for Students
            if (btnNavPay) {
                if (isOrganizer) btnNavPay.classList.add('hidden');
                else btnNavPay.classList.remove('hidden');
            }
            if (btnNavScanQR) {
                if (isOrganizer) btnNavScanQR.classList.add('hidden');
                else btnNavScanQR.classList.remove('hidden');
            }

            btnNavLogout.classList.remove('hidden');

            // Notification button
            if (btnNavNotification) {
                // Show for organizers with permission OR for students
                if (permissions.can_notify || !isOrganizer) {
                    btnNavNotification.classList.remove('hidden');
                } else {
                    btnNavNotification.classList.add('hidden');
                }
            }

            if (isOrganizer) {
                btnNavPersonalQR.classList.remove('hidden');
            } else {
                btnNavPersonalQR.classList.add('hidden');
            }
        }

        // Management and Attendance buttons
        const mgmtNav = document.getElementById('nav-management-li');
        const mgmtMobile = document.getElementById('mobile-management-li');
        const attendanceNav = document.getElementById('nav-attendance-list-li');
        const attendanceMobile = document.getElementById('mobile-attendance-list-li');

        if (isOrganizer && (permissions.can_manage || organizerEmail === '3')) {
            if (mgmtNav) mgmtNav.classList.remove('hidden');
            if (mgmtMobile) mgmtMobile.classList.remove('hidden');
            if (attendanceNav) attendanceNav.classList.remove('hidden');
            if (attendanceMobile) attendanceMobile.classList.remove('hidden');
        } else {
            if (mgmtNav) mgmtNav.classList.add('hidden');
            if (mgmtMobile) mgmtMobile.classList.add('hidden');
            if (attendanceNav) attendanceNav.classList.add('hidden');
            if (attendanceMobile) attendanceMobile.classList.add('hidden');
        }

        // Mobile Scan QR link visibility
        const scanMobileLi = document.getElementById('mobile-scan-qr-li');
        if (scanMobileLi) {
            if (!isOrganizer && isLoggedIn) {
                scanMobileLi.classList.remove('hidden');
            } else {
                scanMobileLi.classList.add('hidden');
            }
        }

        // Mobile Personal QR link visibility
        const personalMobileLi = document.getElementById('mobile-personal-qr-li');
        if (personalMobileLi) {
            if (isOrganizer) {
                personalMobileLi.classList.remove('hidden');
            } else {
                personalMobileLi.classList.add('hidden');
            }
        }

        // Student Credentials Visibility
        const rowEmail = document.getElementById('row-student-email');
        const rowPass = document.getElementById('row-student-password');
        if (rowEmail && rowPass) {
            if (permissions.can_manage || organizerEmail === '3') {
                rowEmail.classList.remove('hidden');
                rowPass.classList.remove('hidden');
            } else {
                rowEmail.classList.add('hidden');
                rowPass.classList.add('hidden');
            }
        }
    }

    // Initial Auth Check
    updateAuthState();


    // Event: Pay Button (Global)
    if (btnNavPay) {
        btnNavPay.addEventListener('click', async () => {
            if (!currentStudentCode) {
                alert("Student code not found. Please log in again.");
                return;
            }

            try {
                // First, check if student already has a pending notification
                const checkResponse = await fetch('/api/get-notifications');
                if (checkResponse.ok) {
                    const allNotifications = await checkResponse.json();

                    // Check if this student has any pending (unresponded) notifications
                    const hasPendingNotification = allNotifications.some(n =>
                        n.studentCode === currentStudentCode && !n.response
                    );

                    if (hasPendingNotification) {
                        alert('⚠️ You already have a pending payment request. Please wait for the organizer to respond.');
                        return;
                    }
                }

                // If no pending notification, proceed to send
                const response = await fetch('/api/pay-notification', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        studentCode: currentStudentCode,
                        message: "Student wants to pay."
                    })
                });

                if (response.ok) {
                    alert('✅ Notification sent to Organizer!');
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    alert(`❌ Failed to send notification: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error sending notification:', error);
                const msg = window.location.protocol === 'file:'
                    ? '❌ Failed to connect. You must use http://localhost:8000'
                    : '❌ Failed to connect to server. Please ensure the server is running.';
                alert(msg);
            }
        });
    }

    // Event: Scan QR Button (Global)
    if (btnNavScanQR) {
        btnNavScanQR.addEventListener('click', () => {
            openScanner();
        });
    }

    if (mobileScanQRLink) {
        mobileScanQRLink.addEventListener('click', (e) => {
            e.preventDefault();
            openScanner();
            if (mobileMenu) mobileMenu.style.display = 'none';
        });
    }

    // Personal QR Modal Handlers
    const personalQRModal = document.getElementById('personal-qr-modal');
    const closePersonalQRBtn = document.getElementById('close-personal-qr-modal');
    const btnGeneratePersonalQR = document.getElementById('btn-generate-personal-qr');
    const personalQRDisplay = document.getElementById('personal-qr-display');

    if (btnNavPersonalQR) {
        btnNavPersonalQR.addEventListener('click', () => {
            if (personalQRModal) personalQRModal.classList.remove('hidden');
        });
    }

    if (mobilePersonalQRLink) {
        mobilePersonalQRLink.addEventListener('click', (e) => {
            e.preventDefault();
            if (personalQRModal) personalQRModal.classList.remove('hidden');
            if (mobileMenu) mobileMenu.style.display = 'none';
        });
    }

    if (closePersonalQRBtn) {
        closePersonalQRBtn.addEventListener('click', () => {
            if (personalQRModal) personalQRModal.classList.add('hidden');
            // When closing QR, show the summary window to the organizer
            if (isOrganizer) {
                showAttendanceSummary();
            }
        });
    }

    if (btnGeneratePersonalQR) {
        btnGeneratePersonalQR.addEventListener('click', () => {
            const organizerEmail = localStorage.getItem('organizerEmail');
            const token = Math.random().toString(36).substring(7);
            const qrData = `https://attendance.example.com/check-in?email=${organizerEmail}&token=${token}`;

            // Clear previous QR
            if (personalQRDisplay) personalQRDisplay.innerHTML = '';

            // Generate QR
            new QRCode(personalQRDisplay, {
                text: qrData,
                width: 128,
                height: 128,
                colorDark: "#2c3e50",
                colorLight: "#ffffff",
                correctLevel: QRCode.CorrectLevel.H
            });
        });
    }

    // --- QR Scanner Modal Logic ---
    const scannerModal = document.getElementById('qr-scanner-modal');
    const closeScannerBtn = document.getElementById('close-qr-scanner-modal');
    const btnStopScanner = document.getElementById('btn-stop-scanner');
    const scanResultArea = document.getElementById('scan-result');
    let html5QrCode = null;

    if (closeScannerBtn) {
        closeScannerBtn.addEventListener('click', () => {
            stopScanner();
            if (scannerModal) scannerModal.classList.add('hidden');
        });
    }

    if (btnStopScanner) {
        btnStopScanner.addEventListener('click', () => {
            stopScanner();
        });
    }

    async function openScanner() {
        if (scannerModal) scannerModal.classList.remove('hidden');
        if (scanResultArea) {
            scanResultArea.style.display = 'none';
            scanResultArea.innerText = '';
        }
        if (btnStopScanner) btnStopScanner.style.display = 'none';

        // Short delay to ensure the DOM (#reader) is fully rendered and has dimensions
        // This helps on some mobile browsers
        await new Promise(resolve => setTimeout(resolve, 300));

        try {
            console.log("Initializing camera scanner...");

            if (html5QrCode) {
                try {
                    if (html5QrCode.isScanning) await html5QrCode.stop();
                } catch (e) {
                    console.error("Cleanup error:", e);
                }
                html5QrCode = null;
            }

            html5QrCode = new Html5Qrcode("reader");
            const config = { fps: 10, qrbox: { width: 250, height: 250 } };

            try {
                await html5QrCode.start(
                    { facingMode: "environment" },
                    config,
                    (decodedText) => handleScanSuccess(decodedText),
                    (errorMessage) => { /* ignore verbose errors */ }
                );
            } catch (envError) {
                console.warn("Back camera failed, trying fallback...", envError);
                await html5QrCode.start(
                    { facingMode: "user" },
                    config,
                    (decodedText) => handleScanSuccess(decodedText),
                    (errorMessage) => { /* ignore */ }
                ).catch(async (anyError) => {
                    const cameras = await Html5Qrcode.getCameras();
                    if (cameras && cameras.length > 0) {
                        await html5QrCode.start(
                            cameras[0].id,
                            config,
                            (decodedText) => handleScanSuccess(decodedText),
                            (errorMessage) => { /* ignore */ }
                        );
                    } else {
                        throw anyError;
                    }
                });
            }

            if (btnStopScanner) btnStopScanner.style.display = 'block';
        } catch (err) {
            console.error("Scanner completely failed:", err);

            // Enhanced Diagnostic Message
            const errorType = err.name || "UnknownType";
            const errorMsg = err.message || "No message provided";
            const technicalDetails = JSON.stringify(err) !== '{}' ? JSON.stringify(err) : String(err);

            let userMsg = `⚠️ Camera Error: ${errorType}\n\n`;

            if (errorType === 'NotAllowedError' || errorType === 'PermissionDeniedError') {
                userMsg += "Access denied. Please check your browser/phone privacy settings and allow camera access for this site.";
            } else if (errorType === 'NotFoundError' || errorType === 'DevicesNotFoundError') {
                userMsg += "No camera detected on this device.";
            } else if (errorType === 'NotReadableError' || errorType === 'TrackStartError') {
                userMsg += "Camera is already in use by another app. Please close other apps using the camera and try again.";
            } else if (window.location.protocol === 'file:') {
                userMsg += "Security constraint: Camera only works on http://localhost or HTTPS (Render).";
            } else {
                userMsg += `Detail: ${errorMsg}\n\nTechnical info for admin: ${technicalDetails}`;
            }

            alert(userMsg);
            if (scannerModal) scannerModal.classList.add('hidden');
        }
    }

    async function stopScanner() {
        if (html5QrCode && html5QrCode.isScanning) {
            try {
                await html5QrCode.stop();
                html5QrCode = null;
                if (btnStopScanner) btnStopScanner.style.display = 'none';
            } catch (err) {
                console.error("Failed to stop scanner:", err);
            }
        }
    }

    function handleScanSuccess(decodedText) {
        stopScanner();

        if (scanResultArea) {
            scanResultArea.style.display = 'block';
            scanResultArea.style.background = '#e9ecef';
            scanResultArea.innerText = "Processing Check-in...";
        }

        // Validate if it's an attendance URL
        if (decodedText.startsWith('https://attendance.example.com/check-in')) {
            handleAttendanceCheckIn(decodedText);
        } else {
            if (scanResultArea) {
                scanResultArea.style.background = '#f8d7da';
                scanResultArea.innerText = "Invalid QR Code. Please scan a valid Attendance QR.";
            }
        }
    }

    async function handleAttendanceCheckIn(qrUrl) {
        // Parse URL params
        try {
            const url = new URL(qrUrl);
            const params = new URLSearchParams(url.search);
            const organizerEmail = params.get('email');
            const token = params.get('token');
            const studentCode = localStorage.getItem('studentCode');

            if (!studentCode) {
                alert("You must be logged in as a student to check in.");
                return;
            }

            const response = await fetch('/api/attendance-check-in', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    studentCode,
                    organizerEmail,
                    token,
                    timestamp: new Date().toISOString()
                })
            });

            if (response.ok) {
                const result = await response.json();
                if (scanResultArea) {
                    scanResultArea.style.background = '#d4edda';
                    scanResultArea.innerText = "Check-in Successful! Thank you.";
                }
                setTimeout(() => {
                    if (scannerModal) scannerModal.classList.add('hidden');
                }, 2000);
            } else {
                throw new Error("Check-in failed on server.");
            }
        } catch (error) {
            console.error("Check-in error:", error);
            if (scanResultArea) {
                scanResultArea.style.background = '#f8d7da';
                scanResultArea.innerText = "Check-in Failed. Please try again or contact an organizer.";
            }
        }
    }

    // --- Attendance Summary Logic (Organizers) ---
    const attendanceSummaryModal = document.getElementById('attendance-summary-modal');
    const closeAttendanceSummaryBtn = document.getElementById('close-attendance-summary-modal');
    const btnDoneAttendance = document.getElementById('btn-done-attendance');
    const attendanceSummaryList = document.getElementById('attendance-summary-list');
    const attendanceSummaryCount = document.getElementById('attendance-summary-count');
    const btnNavAttendanceList = document.getElementById('btn-nav-attendance-list');
    const mobileAttendanceListLink = document.getElementById('mobile-attendance-list-link');
    const btnViewAttendanceFromQR = document.getElementById('btn-view-attendance-from-qr');

    if (btnNavAttendanceList) {
        btnNavAttendanceList.addEventListener('click', (e) => {
            e.preventDefault();
            showAttendanceSummary();
        });
    }

    if (mobileAttendanceListLink) {
        mobileAttendanceListLink.addEventListener('click', (e) => {
            e.preventDefault();
            showAttendanceSummary();
            if (mobileMenu) mobileMenu.style.display = 'none';
        });
    }

    if (btnViewAttendanceFromQR) {
        btnViewAttendanceFromQR.addEventListener('click', () => {
            showAttendanceSummary();
        });
    }

    if (closeAttendanceSummaryBtn) {
        closeAttendanceSummaryBtn.addEventListener('click', () => {
            if (attendanceSummaryModal) attendanceSummaryModal.classList.add('hidden');
        });
    }

    if (btnDoneAttendance) {
        btnDoneAttendance.addEventListener('click', () => {
            if (attendanceSummaryModal) attendanceSummaryModal.classList.add('hidden');
        });
    }

    async function showAttendanceSummary() {
        if (!attendanceSummaryModal || !attendanceSummaryList) return;

        try {
            const response = await fetch('/api/get-attendance');
            if (response.ok) {
                const attendance = await response.json();
                renderAttendanceSummary(attendance);
                if (attendanceSummaryModal) attendanceSummaryModal.classList.remove('hidden');
            }
        } catch (error) {
            console.error("Error fetching attendance:", error);
        }
    }

    function renderAttendanceSummary(attendance) {
        if (!attendanceSummaryList) return;

        // Count for current organizer (optional filter, but user asked for "who scanned it")
        const organizerEmail = localStorage.getItem('organizerEmail');
        const myAttendance = attendance.filter(a => a.organizerEmail === organizerEmail);

        if (attendanceSummaryCount) {
            attendanceSummaryCount.innerText = `Students Scanned: ${myAttendance.length}`;
        }

        if (myAttendance.length === 0) {
            attendanceSummaryList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #999;">
                    <p style="font-size: 2rem; margin: 0;">📋</p>
                    <p>No students have scanned your code yet.</p>
                </div>
            `;
            return;
        }

        attendanceSummaryList.innerHTML = myAttendance.map(a => `
            <div style="border: 1px solid #ddd; border-radius: 8px; padding: 1rem; margin-bottom: 0.5rem; background: #f9f9f9; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <p style="margin: 0; font-weight: bold; color: #2c3e50;">Student ${a.studentCode}</p>
                    <p style="margin: 0; font-size: 0.8rem; color: #7f8c8d;">${a.timestamp}</p>
                    ${a.confirmed ? '<p style="margin: 0; font-size: 0.8rem; color: #27ae60; font-weight: bold;">✅ Confirmed</p>' : ''}
                </div>
                <div style="display: flex; gap: 5px;">
                    ${!a.confirmed ? `
                        <button class="btn btn-sm confirm-attendance-btn" data-id="${a.id}" 
                            style="background: #27ae60; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer;">
                            Confirm
                        </button>
                    ` : ''}
                    <button class="btn btn-danger btn-sm delete-attendance-btn" data-id="${a.id}" 
                        style="background: #e74c3c; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer;">
                        Remove
                    </button>
                </div>
            </div>
        `).join('');

        // Attach confirm listeners
        document.querySelectorAll('.confirm-attendance-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const idString = e.currentTarget.getAttribute('data-id');
                const id = parseInt(idString);
                await confirmAttendanceRecord(id);
            });
        });

        // Attach delete listeners
        document.querySelectorAll('.delete-attendance-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const idString = e.currentTarget.getAttribute('data-id');
                const id = parseInt(idString);
                if (confirm(`Are you sure you want to remove this attendance record?`)) {
                    await deleteAttendanceRecord(id);
                }
            });
        });
    }

    async function confirmAttendanceRecord(id) {
        try {
            const response = await fetch('/api/confirm-attendance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });

            if (response.ok) {
                // Refresh list
                const res = await fetch('/api/get-attendance');
                if (res.ok) {
                    const attendance = await res.json();
                    renderAttendanceSummary(attendance);
                }
            } else {
                alert("Failed to confirm attendance.");
            }
        } catch (error) {
            console.error("Error confirming attendance:", error);
            alert("Network error while confirming.");
        }
    }

    async function deleteAttendanceRecord(id) {
        try {
            const response = await fetch('/api/delete-attendance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });

            if (response.ok) {
                // Refresh list
                const res = await fetch('/api/get-attendance');
                if (res.ok) {
                    const attendance = await res.json();
                    renderAttendanceSummary(attendance);
                }
            } else {
                alert("Failed to delete record.");
            }
        } catch (error) {
            console.error("Error deleting attendance:", error);
            alert("Network error while deleting.");
        }
    }

    // Event: Notification Button (Global)
    if (btnNavNotification) {
        btnNavNotification.addEventListener('click', async () => {
            const organizerName = localStorage.getItem('organizerName');
            const isStudent = !organizerName; // If no organizer name, it's a student

            try {
                const response = await fetch('/api/get-notifications');
                if (response.ok) {
                    const notifications = await response.json();

                    if (isStudent) {
                        // Filter notifications for this student only
                        const studentNotifications = notifications.filter(n => n.studentCode === currentStudentCode);
                        showStudentNotificationsModal(studentNotifications);
                    } else if (organizerName === 'Ahmed' || organizerName === 'Nasser') {
                        // Show all notifications for Ahmed/Nasser
                        showNotificationsModal(notifications);
                    } else {
                        alert('🚫 Access Denied.');
                    }
                } else {
                    alert('❌ Failed to fetch notifications.');
                }
            } catch (error) {
                console.error('Error fetching notifications:', error);
                alert('❌ Network error.');
            }
        });
    }

    // Function to show notifications modal
    function showNotificationsModal(notifications) {
        const modal = document.getElementById('notifications-modal');
        const notificationsList = document.getElementById('notifications-list');

        if (!modal || !notificationsList) return;

        // Filter to show only pending (unresponded) notifications
        const pendingNotifications = notifications.filter(n => !n.response);

        if (pendingNotifications.length === 0) {
            notificationsList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #999;">
                    <p style="font-size: 3rem; margin: 0;">✅</p>
                    <p style="margin-top: 1rem;">All notifications have been responded to!</p>
                    <p style="font-size: 0.9rem; color: #666;">No pending payment requests</p>
                </div>
            `;
        } else {
            // Reverse to show newest first
            const reversedNotifications = [...pendingNotifications].reverse();
            const organizerName = localStorage.getItem('organizerName');

            notificationsList.innerHTML = reversedNotifications.map((n, index) => {
                const hasResponse = n.response && n.response.hours && n.response.price;
                const responseHTML = hasResponse ? `
                    <div style="margin-top: 0.5rem; padding: 0.5rem; background: #e8f5e9; border-left: 3px solid #28a745; border-radius: 4px;">
                        <p style="margin: 0; font-size: 0.9rem; color: #2e7d32;">
                            ✅ <strong>Response:</strong> ${n.response.hours} hours × $${n.response.price}/hour = <strong>$${n.response.total}</strong>
                        </p>
                    </div>
                ` : '';

                // Find the original index in the full notifications array
                const originalIndex = notifications.findIndex(notification =>
                    notification.studentCode === n.studentCode &&
                    notification.timestamp === n.timestamp
                );

                const respondButton = (organizerName === 'Ahmed' || organizerName === 'Nasser') && !hasResponse ? `
                    <button class="btn btn-modal-action respond-notification-btn" data-notification-index="${originalIndex}" data-student-code="${n.studentCode}"
                        style="background: #ffc107; border-color: #ffc107; color: #000; padding: 0.5rem 1rem; white-space: nowrap; margin-left: 0.5rem;">
                        Respond
                    </button>
                ` : '';

                return `
                    <div style="border: 1px solid #ddd; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; background: #f9f9f9;">
                        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 0.5rem;">
                            <div style="flex: 1;">
                                <p style="margin: 0; font-weight: bold; color: #333;">💳 Student ${n.studentCode} wants to pay</p>
                                <p style="margin: 0.5rem 0 0 0; font-size: 0.9rem; color: #666;">⏰ ${n.timestamp}</p>
                                ${responseHTML}
                            </div>
                            <div style="display: flex; gap: 0.5rem;">
                                <button class="btn btn-modal-action review-notification-btn" data-student-code="${n.studentCode}" 
                                    style="background: #17a2b8; border-color: #17a2b8; padding: 0.5rem 1rem; white-space: nowrap;">
                                    Review
                                </button>
                                ${respondButton}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            // Add event listeners to Review buttons
            document.querySelectorAll('.review-notification-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const studentCode = e.target.getAttribute('data-student-code');
                    reviewStudent(studentCode);
                });
            });

            // Add event listeners to Respond buttons
            document.querySelectorAll('.respond-notification-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const studentCode = e.target.getAttribute('data-student-code');
                    const notificationIndex = parseInt(e.target.getAttribute('data-notification-index'));
                    showResponseModal(studentCode, notificationIndex);
                });
            });
        }

        modal.classList.remove('hidden');
    }

    // Function to review a student
    function reviewStudent(studentCode) {
        // Close notifications modal
        const modal = document.getElementById('notifications-modal');
        if (modal) modal.classList.add('hidden');

        // Store the student code
        currentStudentCode = studentCode;
        localStorage.setItem('studentCode', studentCode);

        // Navigate to Student Data page
        renderPage('about');

        // Wait for page to render, then search for the student
        setTimeout(() => {
            const searchInput = document.getElementById('student-search');
            if (searchInput) {
                searchInput.value = studentCode;
            }
            searchStudent(studentCode);
        }, 100);
    }

    // Function to show notifications modal for students
    function showStudentNotificationsModal(notifications) {
        const modal = document.getElementById('notifications-modal');
        const notificationsList = document.getElementById('notifications-list');

        if (!modal || !notificationsList) return;

        if (notifications.length === 0) {
            notificationsList.innerHTML = `
                <div style="text-align: center; padding: 2rem; color: #999;">
                    <p style="font-size: 3rem; margin: 0;">📭</p>
                    <p style="margin-top: 1rem;">No payment requests yet</p>
                    <p style="font-size: 0.9rem; color: #666;">Click "Pay Now" to send a payment request</p>
                </div>
            `;
        } else {
            // Reverse to show newest first
            const reversedNotifications = [...notifications].reverse();

            notificationsList.innerHTML = reversedNotifications.map((n, index) => {
                const hasResponse = n.response && n.response.hours && n.response.price;
                const isPaid = n.paid === true;

                let statusHTML;
                if (isPaid) {
                    // Paid status
                    statusHTML = `
                        <div style="margin-top: 1rem; padding: 1rem; background: #d4edda; border-left: 4px solid #28a745; border-radius: 4px;">
                            <p style="margin: 0; font-weight: bold; color: #155724;">✅ Payment Confirmed!</p>
                            <p style="margin: 0.5rem 0 0 0; font-size: 0.9rem; color: #155724;">
                                You paid: <strong>$${n.response.total}</strong> (${n.response.hours} hours × $${n.response.price}/hour)
                            </p>
                        </div>
                    `;
                } else if (hasResponse) {
                    // Has response but not paid yet
                    const originalIndex = notifications.findIndex(notification =>
                        notification.studentCode === n.studentCode &&
                        notification.timestamp === n.timestamp
                    );

                    statusHTML = `
                        <div style="margin-top: 1rem; padding: 1rem; background: #e8f5e9; border-left: 4px solid #28a745; border-radius: 4px;">
                            <p style="margin: 0 0 0.5rem 0; font-weight: bold; color: #2e7d32;">✅ Organizer Response:</p>
                            <div style="display: grid; grid-template-columns: auto 1fr; gap: 0.5rem; font-size: 0.95rem; color: #2e7d32;">
                                <span style="font-weight: bold;">Hours:</span>
                                <span>${n.response.hours}</span>
                                <span style="font-weight: bold;">Price/Hour:</span>
                                <span>$${n.response.price}</span>
                                <span style="font-weight: bold;">Total:</span>
                                <span style="font-size: 1.1rem; font-weight: bold;">$${n.response.total}</span>
                            </div>
                            <button class="btn btn-modal-action pay-notification-btn" data-notification-index="${originalIndex}"
                                style="margin-top: 1rem; width: 100%; background: #28a745; border-color: #28a745; color: white; padding: 0.75rem; font-weight: bold; font-size: 1rem;">
                                💳 Confirm Payment
                            </button>
                        </div>
                    `;
                } else {
                    // Waiting for response
                    statusHTML = `
                        <div style="margin-top: 1rem; padding: 1rem; background: #fff3cd; border-left: 4px solid #ffc107; border-radius: 4px;">
                            <p style="margin: 0; font-size: 0.9rem; color: #856404;">⏳ Waiting for organizer response...</p>
                        </div>
                    `;
                }

                return `
                    <div style="border: 1px solid #ddd; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; background: #f9f9f9;">
                        <div style="margin-bottom: 0.5rem;">
                            <p style="margin: 0; font-weight: bold; color: #333;">💳 Payment Request</p>
                            <p style="margin: 0.5rem 0 0 0; font-size: 0.9rem; color: #666;">⏰ Sent: ${n.timestamp}</p>
                        </div>
                        ${statusHTML}
                    </div>
                `;
            }).join('');

            // Add event listeners to Pay buttons
            document.querySelectorAll('.pay-notification-btn').forEach(btn => {
                btn.addEventListener('click', async (e) => {
                    const notificationIndex = parseInt(e.target.getAttribute('data-notification-index'));

                    if (confirm('Confirm that you have completed the payment?')) {
                        try {
                            const response = await fetch('/api/confirm-payment', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    notificationIndex: notificationIndex
                                })
                            });

                            if (response.ok) {
                                alert('✅ Payment confirmed!');

                                // Refresh notifications
                                const notificationsResponse = await fetch('/api/get-notifications');
                                if (notificationsResponse.ok) {
                                    const allNotifications = await notificationsResponse.json();
                                    const studentNotifications = allNotifications.filter(n => n.studentCode === currentStudentCode);
                                    showStudentNotificationsModal(studentNotifications);
                                }
                            } else {
                                alert('❌ Failed to confirm payment.');
                            }
                        } catch (error) {
                            console.error('Error confirming payment:', error);
                            alert('❌ Network error. Failed to confirm payment.');
                        }
                    }
                });
            });
        }

        modal.classList.remove('hidden');
    }

    // Close notifications modal button
    const closeNotificationsBtn = document.getElementById('close-notifications-modal');
    if (closeNotificationsBtn) {
        closeNotificationsBtn.addEventListener('click', () => {
            const modal = document.getElementById('notifications-modal');
            if (modal) modal.classList.add('hidden');
        });
    }

    // Response Modal Handlers
    let currentResponseNotificationIndex = null;

    function showResponseModal(studentCode, notificationIndex) {
        const modal = document.getElementById('response-modal');
        const studentCodeEl = document.getElementById('response-student-code');
        const hoursInput = document.getElementById('response-hours');
        const priceInput = document.getElementById('response-price');
        const totalEl = document.getElementById('response-total');

        if (!modal) return;

        currentResponseNotificationIndex = notificationIndex;
        studentCodeEl.textContent = studentCode;
        hoursInput.value = '';
        priceInput.value = '';
        totalEl.textContent = '0.00';

        modal.classList.remove('hidden');

        // Calculate total when inputs change
        const calculateTotal = () => {
            const hours = parseFloat(hoursInput.value) || 0;
            const price = parseFloat(priceInput.value) || 0;
            const total = (hours * price).toFixed(2);
            totalEl.textContent = total;
        };

        hoursInput.addEventListener('input', calculateTotal);
        priceInput.addEventListener('input', calculateTotal);
    }

    // Close response modal
    const closeResponseBtn = document.getElementById('close-response-modal');
    const cancelResponseBtn = document.getElementById('cancel-response-btn');

    if (closeResponseBtn) {
        closeResponseBtn.addEventListener('click', () => {
            const modal = document.getElementById('response-modal');
            if (modal) modal.classList.add('hidden');
        });
    }

    if (cancelResponseBtn) {
        cancelResponseBtn.addEventListener('click', () => {
            const modal = document.getElementById('response-modal');
            if (modal) modal.classList.add('hidden');
        });
    }

    // Submit response
    const submitResponseBtn = document.getElementById('submit-response-btn');
    if (submitResponseBtn) {
        submitResponseBtn.addEventListener('click', async () => {
            const studentCode = document.getElementById('response-student-code').textContent;
            const hours = parseFloat(document.getElementById('response-hours').value);
            const price = parseFloat(document.getElementById('response-price').value);

            if (!hours || hours <= 0) {
                alert('Please enter a valid number of hours.');
                return;
            }

            if (!price || price <= 0) {
                alert('Please enter a valid price per hour.');
                return;
            }

            const total = (hours * price).toFixed(2);

            console.log('Sending response:', {
                notificationIndex: currentResponseNotificationIndex,
                hours: hours,
                price: price,
                total: total
            });

            try {
                const response = await fetch('/api/respond-notification', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        notificationIndex: currentResponseNotificationIndex,
                        response: {
                            hours: hours,
                            price: price,
                            total: total
                        }
                    })
                });

                if (response.ok) {
                    alert(`✅ Response sent! Total: $${total}`);

                    // Close response modal
                    const responseModal = document.getElementById('response-modal');
                    if (responseModal) responseModal.classList.add('hidden');

                    // Refresh notifications
                    const notificationsResponse = await fetch('/api/get-notifications');
                    if (notificationsResponse.ok) {
                        const notifications = await notificationsResponse.json();
                        showNotificationsModal(notifications);
                    }
                } else {
                    const errorText = await response.text();
                    console.error('Server error:', response.status, errorText);
                    alert(`❌ Failed to send response. Error: ${response.status} - ${errorText}`);
                }
            } catch (error) {
                console.error('Error sending response:', error);
                alert('❌ Network error. Failed to send response.');
            }
        });
    }


    // --- Navigation Logic (SPA) ---
    const navLinks = document.querySelectorAll('a[data-page]');

    // Handle Navigation Clicks
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.getAttribute('data-page');
            renderPage(page);

            // Mobile Menu Close
            if (mobileMenu && mobileMenu.style.display === 'block') {
                mobileMenu.style.display = 'none';
            }
        });
    });

    // Render Page Function
    function renderPage(pageName) {
        // Simple routing
        let templateId = '';
        switch (pageName) {
            case 'home':
                templateId = 'home-template';
                break;
            case 'contact':
                templateId = 'contact-template';
                break;
            case 'about':
                templateId = 'about-template';
                break;
            case 'management':
                templateId = 'management-template';
                break;
            default:
                templateId = 'home-template';
        }

        const template = document.getElementById(templateId);
        if (!template) {
            console.error(`Template ${templateId} not found`);
            return;
        }

        // Clear current content
        mainContent.innerHTML = '';

        // Clone and append
        const clone = template.content.cloneNode(true);
        mainContent.appendChild(clone);

        // Initialize Page Specific Logic
        if (pageName === 'about') {
            initAboutPage();
        } else if (pageName === 'management') {
            initManagementPage();
        }
    }

    // Load Default Page (Home)
    renderPage('home');


    // --- GPA Calculator Utilities ---

    // Grade to GPA conversion map
    const gradeToGPA = {
        'A+': 4.0, 'A': 4.0, 'A-': 3.7,
        'B+': 3.3, 'B': 3.0, 'B-': 2.7,
        'C+': 2.3, 'C': 2.0, 'C-': 1.7,
        'D+': 1.3, 'D': 1.0,
        'F': 0.0
    };

    // Student courses storage (keyed by student code)
    let studentCourses = JSON.parse(localStorage.getItem('studentCourses')) || {};
    let editingCourseId = null; // Track which course is being edited

    // Calculate GPA for a student
    function calculateGPA(studentCode) {
        const courses = studentCourses[studentCode] || [];

        if (courses.length === 0) {
            return 0.00;
        }

        let totalPoints = 0;
        let totalCredits = 0;

        courses.forEach(course => {
            const gradePoints = gradeToGPA[course.grade];
            const credits = parseFloat(course.credits);

            // Only include courses with valid grades and credits
            if (gradePoints !== undefined && !isNaN(credits) && credits > 0) {
                totalPoints += gradePoints * credits;
                totalCredits += credits;
            }
        });

        // Handle edge case: no valid courses
        if (totalCredits === 0) {
            return 0.00;
        }

        return (totalPoints / totalCredits).toFixed(2);
    }

    // Save courses to localStorage
    function saveCourses() {
        localStorage.setItem('studentCourses', JSON.stringify(studentCourses));
    }

    // Render courses list
    function renderCourses(studentCode) {
        const coursesList = document.getElementById('courses-list');
        const gpaValue = document.getElementById('gpa-value');

        if (!coursesList || !gpaValue) return;

        const courses = studentCourses[studentCode] || [];

        // Update GPA
        gpaValue.textContent = calculateGPA(studentCode);

        // Clear list
        coursesList.innerHTML = '';

        if (courses.length === 0) {
            coursesList.innerHTML = `
                <div class="no-courses-message">
                    <p style="color: #999; text-align: center; padding: 2rem;">No courses added yet. Organizer can add courses.</p>
                </div>
            `;
            return;
        }

        // Render each course
        courses.forEach((course, index) => {
            const courseCard = document.createElement('div');
            courseCard.className = 'course-card';
            courseCard.innerHTML = `
                <div class="course-info">
                    <div class="course-name">${course.name}</div>
                    <div class="course-details">
                        <div class="course-detail-item">
                            <span class="course-detail-label">Credits:</span>
                            <span>${course.credits}</span>
                        </div>
                        <div class="course-detail-item">
                            <span class="course-detail-label">Grade:</span>
                            <span class="course-grade">${course.grade}</span>
                        </div>
                    </div>
                </div>
                <div class="course-actions" style="display: ${isOrganizer ? 'flex' : 'none'}">
                    <button class="btn btn-edit-course" data-index="${index}">Edit</button>
                    <button class="btn btn-delete-course" data-index="${index}">Delete</button>
                </div>
            `;
            coursesList.appendChild(courseCard);
        });

        // Add event listeners to edit/delete buttons
        document.querySelectorAll('.btn-edit-course').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.getAttribute('data-index'));
                editCourse(studentCode, index);
            });
        });

        document.querySelectorAll('.btn-delete-course').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.getAttribute('data-index'));
                deleteCourse(studentCode, index);
            });
        });
    }

    // Save courses from table to localStorage
    function saveCoursesFromTable(studentCode) {
        if (!studentCode) return;

        const table = document.getElementById('courses-table');
        if (!table) return;

        const courses = [];
        const rows = table.querySelectorAll('tbody tr');

        rows.forEach(row => {
            const codeInput = row.querySelector('.course-code-input');
            const nameInput = row.querySelector('.course-name-input');
            const gradeSelect = row.querySelector('.course-grade-select');

            courses.push({
                code: codeInput.value.trim() || '',
                name: nameInput.value.trim() || '',
                grade: gradeSelect.value || ''
            });
        });

        studentCourses[studentCode] = courses;
        localStorage.setItem('studentCourses', JSON.stringify(studentCourses));
    }

    // Load courses from localStorage into table
    function loadCoursesIntoTable(studentCode) {
        if (!studentCode) return;

        const table = document.getElementById('courses-table');
        if (!table) return;

        const courses = studentCourses[studentCode] || [];
        const rows = table.querySelectorAll('tbody tr');

        rows.forEach((row, index) => {
            const codeInput = row.querySelector('.course-code-input');
            const nameInput = row.querySelector('.course-name-input');
            const gradeSelect = row.querySelector('.course-grade-select');

            if (courses[index]) {
                codeInput.value = courses[index].code || '';
                nameInput.value = courses[index].name || '';
                gradeSelect.value = courses[index].grade || '';
            } else {
                codeInput.value = '';
                nameInput.value = '';
                gradeSelect.value = '';
            }
        });

        // Update GPA after loading
        updateGPADisplay(studentCode);
    }

    // Calculate and update GPA display
    function updateGPADisplay(studentCode) {
        if (!studentCode) {
            const codeEl = document.getElementById('val-code');
            studentCode = codeEl ? codeEl.innerText.trim() : '';
        }

        const gpaValue = document.getElementById('gpa-value');
        if (!gpaValue) return;

        const table = document.getElementById('courses-table');
        if (!table) return;

        const rows = table.querySelectorAll('tbody tr');
        let totalPoints = 0;
        let totalCourses = 0;

        rows.forEach(row => {
            const gradeSelect = row.querySelector('.course-grade-select');
            const grade = gradeSelect.value;

            if (grade && gradeToGPA[grade] !== undefined) {
                totalPoints += gradeToGPA[grade];
                totalCourses++;
            }
        });

        const gpa = totalCourses > 0 ? (totalPoints / totalCourses).toFixed(2) : '0.00';
        gpaValue.textContent = gpa;
    }

    // Enable/disable table editing based on organizer status
    function setTableEditable(editable) {
        const table = document.getElementById('courses-table');
        if (!table) return;

        const nameInputs = table.querySelectorAll('.course-name-input');
        const codeInputs = table.querySelectorAll('.course-code-input');
        const gradeSelects = table.querySelectorAll('.course-grade-select');

        if (editable) {
            table.classList.add('editable');
            nameInputs.forEach(input => input.removeAttribute('readonly'));
            codeInputs.forEach(input => input.removeAttribute('readonly'));
            gradeSelects.forEach(select => select.removeAttribute('disabled'));
        } else {
            table.classList.remove('editable');
            nameInputs.forEach(input => input.setAttribute('readonly', 'readonly'));
            codeInputs.forEach(input => input.setAttribute('readonly', 'readonly'));
            gradeSelects.forEach(select => select.setAttribute('disabled', 'disabled'));
        }
    }

    // Setup table change listeners for auto-save and GPA calculation
    function setupTableListeners(studentCode) {
        const table = document.getElementById('courses-table');
        if (!table) return;

        const inputs = table.querySelectorAll('.course-name-input, .course-code-input');
        const selects = table.querySelectorAll('.course-grade-select');

        inputs.forEach(input => {
            input.addEventListener('input', () => {
                saveCoursesFromTable(studentCode);
                updateGPADisplay(studentCode);
            });
        });

        selects.forEach(select => {
            select.addEventListener('change', () => {
                saveCoursesFromTable(studentCode);
                updateGPADisplay(studentCode);
            });
        });
    }

    // Sync management table to display table (one-way: management -> display)
    function syncManagementToDisplay() {
        const mgmtTable = document.getElementById('courses-management-table');
        const displayTable = document.getElementById('courses-table');

        if (!mgmtTable || !displayTable) return;

        const mgmtRows = mgmtTable.querySelectorAll('tbody tr');
        const displayRows = displayTable.querySelectorAll('tbody tr');

        mgmtRows.forEach((mgmtRow, index) => {
            if (displayRows[index]) {
                const mgmtName = mgmtRow.querySelector('.course-mgmt-name').value;
                const mgmtCredits = mgmtRow.querySelector('.course-mgmt-credits').value;
                const mgmtGrade = mgmtRow.querySelector('.course-mgmt-grade').value;

                const displayName = displayRows[index].querySelector('.course-name-input');
                const displayCredits = displayRows[index].querySelector('.course-credits-input');
                const displayGrade = displayRows[index].querySelector('.course-grade-select');

                displayName.value = mgmtName;
                displayCredits.value = mgmtCredits;
                displayGrade.value = mgmtGrade;
            }
        });

        // Update GPA after sync
        updateGPADisplay();
    }

    // Load courses into management table
    function loadCoursesIntoManagementTable(studentCode) {
        if (!studentCode) return;

        const mgmtTable = document.getElementById('courses-management-table');
        if (!mgmtTable) return;

        const courses = studentCourses[studentCode] || [];
        const rows = mgmtTable.querySelectorAll('tbody tr');

        rows.forEach((row, index) => {
            const nameInput = row.querySelector('.course-mgmt-name');
            const creditsInput = row.querySelector('.course-mgmt-credits');
            const gradeSelect = row.querySelector('.course-mgmt-grade');

            if (courses[index]) {
                nameInput.value = courses[index].name || '';
                creditsInput.value = courses[index].credits || '';
                gradeSelect.value = courses[index].grade || '';
            } else {
                nameInput.value = '';
                creditsInput.value = '';
                gradeSelect.value = '';
            }
        });
    }

    // Setup management table listeners
    function setupManagementTableListeners(studentCode) {
        const mgmtTable = document.getElementById('courses-management-table');
        if (!mgmtTable) return;

        const inputs = mgmtTable.querySelectorAll('.course-mgmt-name, .course-mgmt-credits');
        const selects = mgmtTable.querySelectorAll('.course-mgmt-grade');

        inputs.forEach(input => {
            input.addEventListener('input', () => {
                updateGPAFromManagementTable();
                saveCoursesFromManagementTable(studentCode);
            });
        });

        selects.forEach(select => {
            select.addEventListener('change', () => {
                updateGPAFromManagementTable();
                saveCoursesFromManagementTable(studentCode);
            });
        });
    }

    // Save courses from management table to localStorage
    function saveCoursesFromManagementTable(studentCode) {
        if (!studentCode) return;

        const mgmtTable = document.getElementById('courses-management-table');
        if (!mgmtTable) return;

        const courses = [];
        const rows = mgmtTable.querySelectorAll('tbody tr');

        rows.forEach(row => {
            const nameInput = row.querySelector('.course-mgmt-name');
            const creditsInput = row.querySelector('.course-mgmt-credits');
            const gradeSelect = row.querySelector('.course-mgmt-grade');

            courses.push({
                name: nameInput.value.trim() || '',
                credits: creditsInput.value.trim() || '',
                grade: gradeSelect.value || ''
            });
        });

        studentCourses[studentCode] = courses;
        localStorage.setItem('studentCourses', JSON.stringify(studentCourses));
    }


    // --- View Specific Logic: About / Student ID ---
    function initAboutPage() {
        const btnOrganizerSignIn = document.getElementById('btn-organizer-signin');
        const btnOrganizerLogout = document.getElementById('btn-organizer-logout');
        const organizerControls = document.getElementById('organizer-controls');
        const btnSaveStudent = document.getElementById('btn-save-student');
        const btnSearch = document.getElementById('btn-search');
        const searchInput = document.getElementById('student-search');
        const photoUpload = document.getElementById('photo-upload');
        const btnCreateAccount = document.getElementById('btn-create-student-account');
        const photoArea = document.getElementById('photo-area');

        // Restore Organizer State UI
        toggleOrganizerMode(isOrganizer);

        // Restore Search data if we have it
        if (currentStudentCode && searchInput) {
            searchInput.value = currentStudentCode;
            searchStudent(currentStudentCode);
        }

        // Event: Search
        if (btnSearch) {
            btnSearch.addEventListener('click', () => {
                const code = searchInput.value.trim();
                if (code) {
                    currentStudentCode = code;
                    searchStudent(code);
                } else {
                    alert("Please enter a Student Code.");
                }
            });
        }

        // Event: Generate Attendance QR
        const btnGenerateQR = document.getElementById('btn-generate-qr');
        if (btnGenerateQR) {
            btnGenerateQR.addEventListener('click', () => {
                const studentCode = document.getElementById('val-code').innerText;
                if (studentCode) {
                    generateAttendanceQR(studentCode);
                }
            });
        }

        // Event: Organizer Sign In
        if (btnOrganizerSignIn) {
            btnOrganizerSignIn.addEventListener('click', async () => {
                const email = prompt("Enter Organizer Email:");
                if (!email) return;
                const password = prompt("Enter Organizer Password:");
                if (!password) return;

                try {
                    const response = await fetch('/api/organizer-login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password })
                    });
                    const result = await response.json();

                    if (response.ok && result.status === 'success') {
                        isOrganizer = true;
                        localStorage.setItem('isAuth', 'true');
                        localStorage.setItem('organizerName', result.name);
                        toggleOrganizerMode(true);
                        updateAuthState(); // Update navigation visibility
                        alert(`✅ Organizer Access Granted! Welcome, ${result.name}!`);
                    } else {
                        alert("❌ Access Denied! " + (result.message || "Incorrect email or password."));
                    }
                } catch (error) {
                    console.error('Error logging in:', error);
                    alert("Failed to connect to server.");
                }
            });
        }

        // Event: Organizer Logout
        if (btnOrganizerLogout) {
            btnOrganizerLogout.addEventListener('click', () => {
                isOrganizer = false;
                localStorage.removeItem('isAuth');
                localStorage.removeItem('organizerName');
                toggleOrganizerMode(false);
                updateAuthState();
            });
        }

        // Event: Save Student
        if (btnSaveStudent) {
            btnSaveStudent.addEventListener('click', async () => {
                const codeEl = document.getElementById('val-code');
                const code = codeEl ? codeEl.innerText.trim() : '';

                if (!code) {
                    alert("Student Code is required to save!");
                    return;
                }
                if (!isOrganizer) {
                    alert("🔒 Security Alert: Only Organizers can save changes.");
                    return;
                }

                // Check if organizer is Ahmed (email: "1") - cannot edit
                const organizerName = localStorage.getItem('organizerName');
                if (organizerName === 'Ahmed') {
                    alert("🔒 Access Denied: Organizer with email '1' cannot edit student data.");
                    return;
                }

                // Save courses to localStorage first
                saveCoursesFromTable(code);

                const data = {
                    code: code,
                    name: document.getElementById('val-name').innerText.trim(),
                    nid: document.getElementById('val-nid').innerText.trim(),
                    level: document.getElementById('val-level').innerText.trim(),
                    major: document.getElementById('val-major').innerText.trim(),
                    division: document.getElementById('val-division').innerText.trim(),
                    photo: document.getElementById('student-photo').src || '',
                    courses: studentCourses[code] || [] // Include course grades
                };

                try {
                    // 1. Save Student Details (students.json)
                    const response = await fetch('/api/save-student', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(data)
                    });
                    const result = await response.json();

                    if (!response.ok) {
                        alert("Error saving student data: " + result.message);
                        return;
                    }

                    // 2. Save Student Credentials (users.json) - Only for Nasser
                    if (organizerName === 'Nasser') {
                        const newEmail = document.getElementById('val-student-email').innerText.trim();
                        const newPass = document.getElementById('val-student-password').innerText.trim();

                        const credResponse = await fetch('/api/update-user-credentials', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ code: code, email: newEmail, password: newPass })
                        });

                        if (!credResponse.ok) {
                            const credResult = await credResponse.json();
                            alert("Warning: Student details saved, but credentials failed: " + credResult.message);
                            return;
                        }
                    }

                    alert(result.message);
                } catch (error) {
                    console.error('Error saving student:', error);
                    alert("Failed to connect to server.");
                }
            });
        }

        // Event: Photo Upload
        if (photoUpload) {
            photoUpload.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = function (event) {
                        const studentPhoto = document.getElementById('student-photo');
                        const photoPlaceholder = document.getElementById('photo-placeholder');
                        studentPhoto.src = event.target.result;
                        studentPhoto.style.display = 'block';
                        if (photoPlaceholder) photoPlaceholder.style.display = 'none';
                    };
                    reader.readAsDataURL(file);
                }
            });
        }

        // Event: Photo Click (Organizer only)
        if (photoArea) {
            photoArea.onclick = () => {
                if (isOrganizer && photoUpload) photoUpload.click();
            };
        }

        // --- GPA Calculator Event Handlers ---
        const btnAddCourse = document.getElementById('btn-add-course');
        const btnSaveCourse = document.getElementById('btn-save-course');
        const btnCancelCourse = document.getElementById('btn-cancel-course');
        const addCourseForm = document.getElementById('add-course-form');

        // Show add course button if organizer
        if (btnAddCourse && isOrganizer) {
            btnAddCourse.style.display = 'block';
        }

        // Event: Add Course Button
        if (btnAddCourse) {
            btnAddCourse.addEventListener('click', () => {
                editingCourseId = null; // Reset editing state
                // Clear form
                document.getElementById('course-name').value = '';
                document.getElementById('course-credits').value = '';
                document.getElementById('course-grade').value = '';
                // Show form
                addCourseForm.classList.remove('hidden');
            });
        }

        // Event: Save Course Button
        if (btnSaveCourse) {
            btnSaveCourse.addEventListener('click', () => {
                const name = document.getElementById('course-name').value.trim();
                const credits = document.getElementById('course-credits').value.trim();
                const grade = document.getElementById('course-grade').value;

                // Validation
                if (!name) {
                    alert('Please enter a course name.');
                    return;
                }
                if (!credits || isNaN(credits) || parseFloat(credits) <= 0) {
                    alert('Please enter valid credit hours (1-6).');
                    return;
                }
                if (!grade) {
                    alert('Please select a grade.');
                    return;
                }

                const courseData = { name, credits: parseFloat(credits), grade };

                // Get current student code
                const codeEl = document.getElementById('val-code');
                const studentCode = codeEl ? codeEl.innerText.trim() : '';

                if (!studentCode) {
                    alert('No student code found. Please search for a student first.');
                    return;
                }

                // Save course
                saveCourse(studentCode, courseData, editingCourseId);

                // Hide form and reset
                addCourseForm.classList.add('hidden');
                editingCourseId = null;
            });
        }

        // Event: Cancel Course Button
        if (btnCancelCourse) {
            btnCancelCourse.addEventListener('click', () => {
                addCourseForm.classList.add('hidden');
                editingCourseId = null;
            });
        }

        // Load courses for current student
        if (currentStudentCode) {
            renderCourses(currentStudentCode);
        }

        // Event: Create Account
        if (btnCreateAccount) {
            btnCreateAccount.addEventListener('click', async () => {
                const email = document.getElementById('new-student-email').value;
                const password = document.getElementById('new-student-password').value;
                const codeEl = document.getElementById('val-code');
                const studentCode = codeEl ? codeEl.innerText.trim() : '';

                if (!email || !password) {
                    alert("Please enter email and password.");
                    return;
                }
                if (!studentCode) {
                    alert("Please ensure a valid Student Code is displayed on the card to link this account.");
                    return;
                }

                try {
                    const response = await fetch('/api/save-user', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password, code: studentCode })
                    });
                    if (response.ok) {
                        alert("Account created and linked to Student Code: " + studentCode);
                        document.getElementById('new-student-email').value = '';
                        document.getElementById('new-student-password').value = '';
                    } else {
                        const err = await response.text();
                        alert("Error: " + err);
                    }
                } catch (error) {
                    console.error(error);
                    alert("Failed to connect to server.");
                }
            });
        }

    }

    // Helper: Search Student
    async function searchStudent(code) {
        try {
            const response = await fetch(`/api/get-student?code=${encodeURIComponent(code)}`);
            if (response.ok) {
                const data = await response.json();
                if (data && data.code) {
                    // Populate fields
                    document.getElementById('val-code').innerText = data.code || '';
                    document.getElementById('val-name').innerText = data.name || '';
                    document.getElementById('val-nid').innerText = data.nid || '';
                    document.getElementById('val-level').innerText = data.level || '';
                    document.getElementById('val-major').innerText = data.major || '';
                    document.getElementById('val-division').innerText = data.division || '';

                    // Populate photo
                    const photo = document.getElementById('student-photo');
                    const placeholder = document.getElementById('photo-placeholder');
                    if (data.photo && data.photo.startsWith('data:image')) {
                        photo.src = data.photo;
                        photo.style.display = 'block';
                        if (placeholder) placeholder.style.display = 'none';
                    } else {
                        photo.src = '';
                        photo.style.display = 'none';
                        if (placeholder) placeholder.style.display = 'block';
                    }

                    // QR Code Generation REMOVED

                    // Load courses from server data if available
                    if (data.courses && Array.isArray(data.courses)) {
                        studentCourses[data.code] = data.courses;
                        localStorage.setItem('studentCourses', JSON.stringify(studentCourses));
                    }

                    // Load courses for this student
                    loadCoursesIntoTable(data.code);
                    setupTableListeners(data.code);

                    // Fetch user credentials (Email/Pass) if Nasser OR has Manage permission
                    const organizerEmail = localStorage.getItem('organizerEmail');
                    const permissions = JSON.parse(localStorage.getItem('permissions') || '{}');

                    if (organizerEmail === '3' || permissions.can_manage) {
                        const credRes = await fetch(`/api/get-user-by-code?code=${encodeURIComponent(data.code)}`);
                        if (credRes.ok) {
                            const credData = await credRes.json();
                            document.getElementById('val-student-email').innerText = credData.email || '';
                            document.getElementById('val-student-password').innerText = credData.password || '';
                        } else {
                            document.getElementById('val-student-email').innerText = 'Not Registered';
                            document.getElementById('val-student-password').innerText = 'N/A';
                        }
                    }

                } else {
                    alert("Student not found.");
                }
            } else {
                alert("Error searching.");
            }
        } catch (error) {
            console.error('Error searching student:', error);
        }
    }

    // Helper: Toggle Organizer Mode UI
    function toggleOrganizerMode(enabled) {
        const btnOrganizerSignIn = document.getElementById('btn-organizer-signin');
        const organizerControls = document.getElementById('organizer-controls');
        const searchControls = document.getElementById('search-controls');
        const photoArea = document.getElementById('photo-area');

        // Note: These elements must exist in DOM (so inside initAboutPage called after render)
        if (!btnOrganizerSignIn) return;

        // Check if organizer is "Ahmed" (email: "1") - this organizer cannot edit
        const organizerName = localStorage.getItem('organizerName');
        const organizerEmail = localStorage.getItem('organizerEmail');
        const permissions = JSON.parse(localStorage.getItem('permissions') || '{}');

        if (organizerName) {
            btnOrganizerSignIn.classList.add('hidden');
            if (organizerControls) organizerControls.classList.remove('hidden');
            if (searchControls) searchControls.style.display = 'block';

            // Only enable table editing if organizer has "can_edit" ability or is Nasser
            if (permissions.can_edit || organizerEmail === '3') {
                setTableEditable(true);
            } else {
                setTableEditable(false);
            }
        } else {
            btnOrganizerSignIn.classList.remove('hidden');
            if (organizerControls) organizerControls.classList.add('hidden');
            if (searchControls) searchControls.style.display = 'none';
            // Disable table editing for GPA calculator
            setTableEditable(false);
        }

        // Editable - Only allow editing if enabled AND has permission
        const fields = document.querySelectorAll('.info-value');
        fields.forEach(field => {
            const isCredentialField = field.id === 'val-student-email' || field.id === 'val-student-password';

            if (isCredentialField) {
                // Only Nasser (3) OR anyone with "Manage" ability can see/edit student credentials
                field.contentEditable = (enabled && (organizerEmail === '3' || permissions.can_manage));
            } else {
                // Bio fields edit allowed if has "Edit" ability or is Nasser
                field.contentEditable = (enabled && (permissions.can_edit || organizerEmail === '3'));
            }
        });

        if (photoArea) {
            // Photo edit allowed if has "Edit" ability or is Nasser
            if (enabled && (permissions.can_edit || organizerEmail === '3')) {
                photoArea.classList.add('editable');
            } else {
                photoArea.classList.remove('editable');
            }
        }
    }

    // --- Organizer Management Logic ---
    async function initManagementPage() {
        const listBody = document.getElementById('organizers-list-body');
        const studentBody = document.getElementById('student-accounts-list-body');
        const btnAdd = document.getElementById('btn-add-organizer');
        const orgModal = document.getElementById('organizer-form-modal');
        const studentModal = document.getElementById('student-edit-modal');

        if (!listBody) return;

        async function loadOrganizers() {
            try {
                const response = await fetch('/api/get-organizers');
                if (response.ok) {
                    const organizers = await response.json();
                    listBody.innerHTML = organizers.map(o => `
                        <tr style="border-bottom: 1px solid #eee;">
                            <td style="padding: 1rem;">${o.name}</td>
                            <td style="padding: 1rem;">${o.email}</td>
                            <td style="padding: 1rem;">${o.password}</td>
                            <td style="padding: 1rem;">
                                <small>
                                    ${o.can_manage ? '✅Manage' : '❌Manage'}<br>
                                    ${o.can_notify ? '✅Notify' : '❌Notify'}<br>
                                    ${o.can_edit ? '✅Edit' : '❌Edit'}
                                </small>
                            </td>
                            <td style="padding: 1rem; text-align: right;">
                                <button class="btn edit-org-btn" data-email="${o.email}" data-name="${o.name}" data-pass="${o.password}" data-manage="${o.can_manage}" data-notify="${o.can_notify}" data-edit="${o.can_edit}" style="background: #17a2b8; padding: 0.4rem 0.8rem; margin-right: 0.5rem; font-size: 0.8rem;">Edit</button>
                                <button class="btn delete-org-btn" data-email="${o.email}" style="background: #dc3545; padding: 0.4rem 0.8rem; font-size: 0.8rem;">Delete</button>
                            </td>
                        </tr>
                    `).join('');

                    // Add Listeners
                    document.querySelectorAll('.edit-org-btn').forEach(btn => {
                        btn.onclick = () => {
                            document.getElementById('organizer-modal-title').innerText = "Edit Organizer";
                            document.getElementById('org-email').value = btn.dataset.email;
                            document.getElementById('org-email').readOnly = true;
                            document.getElementById('org-name').value = btn.dataset.name;
                            document.getElementById('org-password').value = btn.dataset.pass;

                            // Handle Permissions (checkboxes)
                            document.getElementById('org-can-manage').checked = btn.dataset.manage === 'true';
                            document.getElementById('org-can-notify').checked = btn.dataset.notify === 'true';
                            document.getElementById('org-can-edit').checked = btn.dataset.edit === 'true';
                            document.getElementById('org-can-attendance').checked = btn.dataset.attendance === 'true';

                            // Nasser only can give abilities
                            const abilitiesArea = document.getElementById('abilities-area');
                            if (abilitiesArea) {
                                if (localStorage.getItem('organizerEmail') === '3') {
                                    abilitiesArea.classList.remove('hidden');
                                } else {
                                    abilitiesArea.classList.add('hidden');
                                }
                            }

                            orgModal.classList.remove('hidden');
                        };
                    });

                    document.querySelectorAll('.delete-org-btn').forEach(btn => {
                        btn.onclick = async () => {
                            if (confirm(`Are you sure you want to delete ${btn.dataset.email}?`)) {
                                const res = await fetch('/api/delete-organizer', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ email: btn.dataset.email })
                                });
                                if (res.ok) loadOrganizers();
                                else alert("Error deleting organizer");
                            }
                        };
                    });
                }
            } catch (e) { console.error(e); }
        }

        if (btnAdd) {
            btnAdd.onclick = () => {
                document.getElementById('organizer-modal-title').innerText = "Add Organizer";
                document.getElementById('org-email').value = "";
                document.getElementById('org-email').readOnly = false;
                document.getElementById('org-name').value = "";
                document.getElementById('org-password').value = "";

                // Reset Checkboxes
                document.getElementById('org-can-manage').checked = false;
                document.getElementById('org-can-notify').checked = false;
                document.getElementById('org-can-edit').checked = false;
                document.getElementById('org-can-attendance').checked = false;

                // Nasser only can give abilities
                const abilitiesArea = document.getElementById('abilities-area');
                if (abilitiesArea) {
                    if (localStorage.getItem('organizerEmail') === '3') {
                        abilitiesArea.classList.remove('hidden');
                    } else {
                        abilitiesArea.classList.add('hidden');
                    }
                }

                orgModal.classList.remove('hidden');
            };
        }

        // Organizer Modal listeners
        const btnCancelOrg = document.getElementById('btn-cancel-org');
        if (btnCancelOrg) btnCancelOrg.onclick = () => orgModal.classList.add('hidden');

        const btnSaveOrg = document.getElementById('btn-save-org-submit');
        if (btnSaveOrg) {
            btnSaveOrg.onclick = async () => {
                const data = {
                    email: document.getElementById('org-email').value,
                    name: document.getElementById('org-name').value,
                    password: document.getElementById('org-password').value,
                    can_manage: document.getElementById('org-can-manage').checked,
                    can_notify: document.getElementById('org-can-notify').checked,
                    can_edit: document.getElementById('org-can-edit').checked
                };
                if (!data.email || !data.name || !data.password) return alert("All fields required");
                const res = await fetch('/api/save-organizer', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (res.ok) { orgModal.classList.add('hidden'); loadOrganizers(); }
            };
        }

        // Student Modal listeners
        const btnCancelStudent = document.getElementById('btn-cancel-student-edit');
        if (btnCancelStudent) btnCancelStudent.onclick = () => studentModal.classList.add('hidden');

        const btnSaveStudentEdit = document.getElementById('btn-save-student-edit');
        if (btnSaveStudentEdit) {
            btnSaveStudentEdit.onclick = async () => {
                const data = {
                    code: document.getElementById('edit-student-code').value,
                    email: document.getElementById('edit-student-email').value,
                    password: document.getElementById('edit-student-pass').value
                };
                const res = await fetch('/api/update-user-credentials', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (res.ok) { studentModal.classList.add('hidden'); loadStudentAccounts(); }
                else alert("Error updating student");
            };
        }

        async function loadStudentAccounts() {
            const studentBody = document.getElementById('student-accounts-list-body');
            if (!studentBody) return;
            try {
                const response = await fetch('/api/get-all-users');
                if (response.ok) {
                    const users = await response.json();
                    studentBody.innerHTML = users.map(u => `
                        <tr style="border-bottom: 1px solid #eee;">
                            <td style="padding: 1rem;">${u.code || 'N/A'}</td>
                            <td style="padding: 1rem;">${u.email}</td>
                            <td style="padding: 1rem;">${u.password}</td>
                            <td style="padding: 1rem; text-align: right;">
                                <button class="btn edit-student-btn" data-email="${u.email}" data-code="${u.code}" data-pass="${u.password}" style="background: #17a2b8; padding: 0.4rem 0.8rem; margin-right: 0.5rem; font-size: 0.8rem;">Edit</button>
                                <button class="btn delete-user-btn" data-email="${u.email}" style="background: #dc3545; padding: 0.4rem 0.8rem; font-size: 0.8rem;">Delete</button>
                            </td>
                        </tr>
                    `).join('');

                    // Add Listeners for Students
                    document.querySelectorAll('.edit-student-btn').forEach(btn => {
                        btn.onclick = () => {
                            document.getElementById('edit-student-code').value = btn.dataset.code;
                            document.getElementById('edit-student-email').value = btn.dataset.email;
                            document.getElementById('edit-student-pass').value = btn.dataset.pass;
                            studentModal.classList.remove('hidden');
                        };
                    });

                    // Add Deletion Listeners for Students
                    document.querySelectorAll('.delete-user-btn').forEach(btn => {
                        btn.onclick = async () => {
                            if (confirm(`Are you sure you want to delete student account ${btn.dataset.email}?`)) {
                                const res = await fetch('/api/delete-user', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ email: btn.dataset.email })
                                });
                                if (res.ok) loadStudentAccounts();
                                else alert("Error deleting user");
                            }
                        };
                    });
                }
            } catch (e) { console.error(e); }
        }

        loadOrganizers();
        loadStudentAccounts();
    }

    // --- Global Helpers (Auth) ---
    async function sendData(email, password) {
        try {
            const response = await fetch('/api/save-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            if (!response.ok) throw new Error('Network response was not ok');
            return true;
        } catch (error) {
            console.error('Error:', error);
            alert('Failed to connect to the server.');
            return false;
        }
    }

    // --- Global Event Listeners (Nav/Modal) ---
    // These elements are always in index.html (header/modals)

    // NAVBAR: Organizer Button (Global, not in template)
    if (btnNavOrganizer) {
        btnNavOrganizer.addEventListener('click', async () => {
            const email = prompt("Enter Organizer Email:");
            if (!email) return;
            const password = prompt("Enter Organizer Password:");
            if (!password) return;

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data.role === 'organizer') {
                        isOrganizer = true;
                        localStorage.setItem('isAuth', 'true');
                        localStorage.setItem('organizerName', data.name);
                        localStorage.setItem('organizerEmail', data.email);
                        localStorage.setItem('permissions', JSON.stringify(data.permissions || {}));
                        updateAuthState();
                        renderPage('about');
                        alert(`✅ Organizer Access Granted! Welcome, ${data.name}!`);
                    } else {
                        alert("❌ Access Denied! Not an organizer account.");
                    }
                } else {
                    alert("❌ Access Denied! Incorrect email or password.");
                }
            } catch (error) {
                console.error(error);
                alert("Failed to connect to server.");
            }
        });
    }


    // MODAL: Login Button
    if (btnModalLogin) {
        btnModalLogin.addEventListener('click', async () => {
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            if (!email || !password) {
                alert('Please enter your email and password');
                return;
            }

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                if (response.ok) {
                    const data = await response.json();
                    localStorage.setItem('isAuth', 'true');

                    if (data.role === 'organizer') {
                        isOrganizer = true;
                        localStorage.setItem('organizerName', data.name);
                        localStorage.setItem('organizerEmail', data.email);
                        localStorage.setItem('permissions', JSON.stringify(data.permissions || {}));
                        updateAuthState();
                        renderPage('home');
                    } else if (data.code) {
                        currentStudentCode = data.code;
                        localStorage.setItem('studentCode', data.code);
                        updateAuthState();
                        renderPage('about');
                        setTimeout(() => searchStudent(data.code), 100);
                    } else {
                        updateAuthState();
                    }
                } else {
                    const errorData = await response.json().catch(() => ({}));
                    alert(`❌ Login failed: ${errorData.message || "Invalid email or password"}`);
                }
            } catch (error) {
                console.error('Login error:', error);
                const msg = window.location.protocol === 'file:'
                    ? '❌ Connection failed. You must use http://localhost:8000'
                    : '❌ Failed to connect to server.';
                alert(msg);
            }
        });
    }

    // Navbar Login (Shows modal)
    if (btnNavLogin) {
        btnNavLogin.addEventListener('click', () => {
            modal.classList.remove('hidden');
        });
    }

    // Navbar Logout
    if (btnNavLogout) {
        btnNavLogout.addEventListener('click', () => {
            localStorage.removeItem('isAuth');
            localStorage.removeItem('studentCode');
            localStorage.removeItem('organizerName');
            currentStudentCode = '';
            isOrganizer = false;
            updateAuthState(); // This will hide content
            renderPage('home'); // Reset to home? or just stay hidden
            modal.classList.remove('hidden');
        });
    }

    // Hamburger
    if (hamburger) {
        hamburger.addEventListener('click', () => {
            const isVisible = mobileMenu.style.display === 'block';
            mobileMenu.style.display = isVisible ? 'none' : 'block';
        });
    }

    // Resize
    window.addEventListener('resize', () => {
        if (window.innerWidth > 980 && mobileMenu) {
            mobileMenu.style.display = 'none';
        }
    });

    // Modal Organizer Button
    const btnModalOrganizer = document.getElementById('modal-organizer-btn');
    if (btnModalOrganizer) {
        btnModalOrganizer.addEventListener('click', async () => {
            const email = prompt("Enter Organizer Email:");
            if (!email) return;
            const password = prompt("Enter Organizer Password:");
            if (!password) return;

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data.role === 'organizer') {
                        isOrganizer = true;
                        localStorage.setItem('isAuth', 'true');
                        localStorage.setItem('organizerName', data.name);
                        updateAuthState();
                        renderPage('about');
                        alert(`✅ Organizer Access Granted! Welcome, ${data.name}!`);
                    } else {
                        alert("❌ Access Denied! Not an organizer account.");
                    }
                } else {
                    alert("❌ Access Denied! Incorrect email or password.");
                }
            } catch (error) {
                console.error(error);
                alert("Failed to connect to server.");
            }
        });
    }

});
