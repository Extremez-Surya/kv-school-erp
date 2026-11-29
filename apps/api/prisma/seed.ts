import "dotenv/config";
import {
  PrismaClient,
  UserRole,
  StaffCategory,
  ParentRelation,
  AttendanceStatus,
} from "@prisma/client";
import { hashPassword } from "../src/lib/crypto.js";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding rich KV Sec 5 Dwarka School ERP database...");

  const defaultPass = await hashPassword("KvDwarka@2026");

  // 1. Academic Session (April 2026 - March 2027)
  const session = await prisma.academicSession.upsert({
    where: { name: "2026-27" },
    update: { isActive: true },
    create: {
      name: "2026-27",
      startDate: new Date("2026-04-01"),
      endDate: new Date("2027-03-31"),
      isActive: true,
    },
  });

  // 2. Classes I to XII
  const romanClasses = [
    "I",
    "II",
    "III",
    "IV",
    "V",
    "VI",
    "VII",
    "VIII",
    "IX",
    "X",
    "XI",
    "XII",
  ];
  const classes = [];
  for (let i = 0; i < romanClasses.length; i++) {
    const cls = await prisma.schoolClass.upsert({
      where: { name: romanClasses[i] },
      update: { sortOrder: i + 1 },
      create: { name: romanClasses[i], sortOrder: i + 1 },
    });
    classes.push(cls);
  }

  // 3. Core Staff Users (CEO, Principal, VP, Admin, Teachers, Librarian, Accounts)
  const staffSeeds = [
    {
      loginId: "KV-CEO-000",
      role: UserRole.CEO,
      employeeCode: "EMP-000",
      fullName: "Vinay Kumar (CEO)",
      staffCategory: StaffCategory.ADMIN,
      designation: "Chief Executive Officer",
      department: "Executive",
    },
    {
      loginId: "KV-PRIN-001",
      role: UserRole.PRINCIPAL,
      employeeCode: "EMP-001",
      fullName: "Dr. R. K. Sharma",
      staffCategory: StaffCategory.ADMIN,
      designation: "Principal",
      department: "Administration",
    },
    {
      loginId: "KV-VP-002",
      role: UserRole.VICE_PRINCIPAL,
      employeeCode: "EMP-002",
      fullName: "Mrs. Meenakshi Verma",
      staffCategory: StaffCategory.ADMIN,
      designation: "Vice Principal",
      department: "Administration",
    },
    {
      loginId: "KV-ADM-003",
      role: UserRole.ADMIN,
      employeeCode: "EMP-003",
      fullName: "Mr. Suresh Nair",
      staffCategory: StaffCategory.ADMIN,
      designation: "Office Superintendent",
      department: "Office ERP",
    },
    {
      loginId: "KV-TCH-101",
      role: UserRole.TEACHER,
      employeeCode: "EMP-101",
      fullName: "Mrs. Anjali Gupta",
      staffCategory: StaffCategory.TEACHING,
      designation: "PGT Mathematics",
      department: "Mathematics",
    },
    {
      loginId: "KV-TCH-102",
      role: UserRole.TEACHER,
      employeeCode: "EMP-102",
      fullName: "Mr. Rajeshwar Iyer",
      staffCategory: StaffCategory.TEACHING,
      designation: "PGT Physics",
      department: "Science",
    },
    {
      loginId: "KV-TCH-103",
      role: UserRole.TEACHER,
      employeeCode: "EMP-103",
      fullName: "Ms. Priya Nair",
      staffCategory: StaffCategory.TEACHING,
      designation: "TGT English",
      department: "English",
    },
    {
      loginId: "KV-TCH-104",
      role: UserRole.TEACHER,
      employeeCode: "EMP-104",
      fullName: "Mr. Amitabh Joshi",
      staffCategory: StaffCategory.TEACHING,
      designation: "PGT Computer Science",
      department: "Computer Science",
    },
    {
      loginId: "KV-LIB-201",
      role: UserRole.LIBRARIAN,
      employeeCode: "EMP-201",
      fullName: "Mr. Vivek Tiwari",
      staffCategory: StaffCategory.LIBRARIAN,
      designation: "Senior Librarian",
      department: "Library",
    },
    {
      loginId: "KV-ACC-301",
      role: UserRole.ACCOUNTS,
      employeeCode: "EMP-301",
      fullName: "Mrs. Kavita Malhotra",
      staffCategory: StaffCategory.ACCOUNTS,
      designation: "Accounts Clerk",
      department: "Accounts",
    },
  ];

  const teacherIds: string[] = [];
  let principalUserId: string | null = null;

  for (const s of staffSeeds) {
    const user = await prisma.user.upsert({
      where: { loginId: s.loginId },
      update: {},
      create: {
        loginId: s.loginId,
        passwordHash: defaultPass,
        role: s.role,
        mustChangePassword: false,
        staffProfile: {
          create: {
            employeeCode: s.employeeCode,
            fullName: s.fullName,
            staffCategory: s.staffCategory,
            designation: s.designation,
            department: s.department,
          },
        },
      },
      include: { staffProfile: true },
    });

    if (s.role === UserRole.TEACHER && user.staffProfile) {
      teacherIds.push(user.staffProfile.id);
    }
    if (s.role === UserRole.PRINCIPAL) {
      principalUserId = user.id;
    }
  }

  // 4. Sections: X-A, X-B, IX-A
  const classX = classes.find((c) => c.name === "X")!;
  const classIX = classes.find((c) => c.name === "IX")!;

  const sectionXA = await prisma.section.upsert({
    where: {
      sessionId_classId_name: {
        sessionId: session.id,
        classId: classX.id,
        name: "A",
      },
    },
    update: { classTeacherId: teacherIds[0] ?? null },
    create: {
      sessionId: session.id,
      classId: classX.id,
      name: "A",
      classTeacherId: teacherIds[0] ?? null,
    },
  });

  const sectionXB = await prisma.section.upsert({
    where: {
      sessionId_classId_name: {
        sessionId: session.id,
        classId: classX.id,
        name: "B",
      },
    },
    update: { classTeacherId: teacherIds[1] ?? null },
    create: {
      sessionId: session.id,
      classId: classX.id,
      name: "B",
      classTeacherId: teacherIds[1] ?? null,
    },
  });

  const sectionIXA = await prisma.section.upsert({
    where: {
      sessionId_classId_name: {
        sessionId: session.id,
        classId: classIX.id,
        name: "A",
      },
    },
    update: { classTeacherId: teacherIds[2] ?? null },
    create: {
      sessionId: session.id,
      classId: classIX.id,
      name: "A",
      classTeacherId: teacherIds[2] ?? null,
    },
  });

  // 5. Subjects
  const subjectSeeds = [
    { code: "MATH-041", name: "Mathematics" },
    { code: "SCI-086", name: "Science" },
    { code: "ENG-184", name: "English" },
    { code: "CS-083", name: "Computer Science" },
  ];
  const subjects = [];
  for (const sub of subjectSeeds) {
    subjects.push(
      await prisma.subject.upsert({
        where: { code: sub.code },
        update: {},
        create: sub,
      })
    );
  }

  // 6. Seed 15 Realistic KV Students across X-A, X-B, IX-A + Today's Attendance
  const studentNames = [
    "Aarav Kumar",
    "Ananya Sharma",
    "Rohan Verma",
    "Diya Nair",
    "Kabir Singh",
    "Ishita Patel",
    "Vivaan Mehta",
    "Saanvi Joshi",
    "Aditya Tiwari",
    "Meera Iyer",
    "Arjun Malhotra",
    "Kavya Gupta",
    "Devansh Rao",
    "Naina Kapoor",
    "Pranav Bansal",
  ];
  const houses = ["Shivaji", "Tagore", "Ashoka", "Raman"];
  const targetSections = [sectionXA, sectionXB, sectionIXA];
  const todayDate = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  const enrollmentIdsXA: string[] = [];

  for (let i = 0; i < studentNames.length; i++) {
    const idxStr = String(i + 1).padStart(4, "0");
    const loginId = `KV-S-2026-${idxStr}`;
    const admNo = `ADM-2018-${412 + i}`;
    const sec = targetSections[i % 3];
    const rollNo = Math.floor(i / 3) + 1;

    const studentUser = await prisma.user.upsert({
      where: { loginId },
      update: {},
      create: {
        loginId,
        passwordHash: defaultPass,
        role: UserRole.STUDENT,
        mustChangePassword: false,
        studentProfile: {
          create: {
            admissionNo: admNo,
            fullName: studentNames[i],
            dob: new Date("2011-08-15"),
            gender: i % 2 === 0 ? "MALE" : "FEMALE",
            bloodGroup: "B+",
            house: houses[i % 4],
          },
        },
      },
      include: { studentProfile: true },
    });

    if (studentUser.studentProfile) {
      const enr = await prisma.studentEnrollment.upsert({
        where: {
          studentId_sessionId: {
            studentId: studentUser.studentProfile.id,
            sessionId: session.id,
          },
        },
        update: {},
        create: {
          studentId: studentUser.studentProfile.id,
          sessionId: session.id,
          sectionId: sec.id,
          rollNo,
        },
      });

      if (sec.id === sectionXA.id) {
        enrollmentIdsXA.push(enr.id);
      }

      // Mark today's attendance for rich demo dashboard
      const status: AttendanceStatus =
        i === 4 ? "ABSENT" : i === 9 ? "LATE" : "PRESENT";
      await prisma.attendanceRecord.upsert({
        where: {
          studentEnrollmentId_date: {
            studentEnrollmentId: enr.id,
            date: todayDate,
          },
        },
        update: { status },
        create: {
          sessionId: session.id,
          studentEnrollmentId: enr.id,
          date: todayDate,
          status,
        },
      });

      if (i === 0) {
        const parentUser = await prisma.user.upsert({
          where: { loginId: "KV-P-9811000001" },
          update: {},
          create: {
            loginId: "KV-P-9811000001",
            passwordHash: defaultPass,
            role: UserRole.PARENT,
            mustChangePassword: false,
            parentProfile: {
              create: {
                fullName: "Rajesh Kumar",
                phone: "9811000001",
                email: "rajesh.kumar@example.com",
              },
            },
          },
          include: { parentProfile: true },
        });
        if (parentUser.parentProfile) {
          await prisma.parentStudentLink.upsert({
            where: {
              parentId_studentId: {
                parentId: parentUser.parentProfile.id,
                studentId: studentUser.studentProfile.id,
              },
            },
            update: {},
            create: {
              parentId: parentUser.parentProfile.id,
              studentId: studentUser.studentProfile.id,
              relation: ParentRelation.FATHER,
              isPrimary: true,
            },
          });
        }
      }
    }
  }

  // 7. Sample Timetable Slots for X-A
  if (teacherIds.length >= 4 && subjects.length >= 4) {
    for (let day = 1; day <= 5; day++) {
      for (let p = 1; p <= 4; p++) {
        const subIdx = (day + p) % 4;
        await prisma.timetableSlot.upsert({
          where: {
            sessionId_sectionId_dayOfWeek_periodNo: {
              sessionId: session.id,
              sectionId: sectionXA.id,
              dayOfWeek: day,
              periodNo: p,
            },
          },
          update: {},
          create: {
            sessionId: session.id,
            sectionId: sectionXA.id,
            dayOfWeek: day,
            periodNo: p,
            startTime: `0${7 + p}:20`.slice(-5),
            endTime: `0${8 + p}:00`.slice(-5),
            subjectId: subjects[subIdx].id,
            teacherId: teacherIds[subIdx],
            roomNo: "R-204",
          },
        });
      }
    }
  }

  // 8. Sample Exam & Marks
  const exam = await prisma.exam.upsert({
    where: {
      sessionId_name: {
        sessionId: session.id,
        name: "PT-1 (Periodic Test 1)",
      },
    },
    update: { isPublished: true },
    create: {
      sessionId: session.id,
      name: "PT-1 (Periodic Test 1)",
      maxMarks: 100,
      isPublished: true,
    },
  });

  const sampleMarks = [94, 86, 78, 91, 68];
  for (let i = 0; i < enrollmentIdsXA.length; i++) {
    const score = sampleMarks[i % sampleMarks.length];
    const grade = score >= 91 ? "A1" : score >= 81 ? "A2" : score >= 71 ? "B1" : "B2";
    await prisma.examMark.upsert({
      where: {
        examId_studentEnrollmentId_subjectId: {
          examId: exam.id,
          studentEnrollmentId: enrollmentIdsXA[i],
          subjectId: subjects[0].id,
        },
      },
      update: { obtainedMarks: score, grade },
      create: {
        examId: exam.id,
        studentEnrollmentId: enrollmentIdsXA[i],
        subjectId: subjects[0].id,
        obtainedMarks: score,
        maxMarks: 100,
        grade,
      },
    });
  }

  // 9. Sample Circulars
  if (principalUserId) {
    const titles = [
      {
        title: "Welcome to Academic Session 2026-27",
        body: "Morning assembly begins at 7:50 AM sharp in the main ground.",
      },
      {
        title: "PT-1 Results Published & PTM Notice",
        body: "Parents can view PT-1 marks on the portal and attend PTM on Saturday.",
      },
    ];
    for (const c of titles) {
      const exists = await prisma.circular.findFirst({ where: { title: c.title } });
      if (!exists) {
        await prisma.circular.create({
          data: {
            sessionId: session.id,
            title: c.title,
            body: c.body,
            audience: "ALL",
            status: "PUBLISHED",
            createdById: principalUserId,
            approvedById: principalUserId,
            publishedAt: new Date(),
          },
        });
      }
    }
  }

  // 10. Sample VVN Fee Receipts
  const existingFees = await prisma.feeReceipt.count();
  if (existingFees === 0) {
    await prisma.feeReceipt.createMany({
      data: [
        {
          receiptNo: "KV-VVN-260001",
          admissionNo: "ADM-2018-0412",
          studentName: "Aarav Kumar",
          quarter: "Q1 (Apr-Jun 2026)",
          vvnAmount: 1500,
          tuitionFee: 0,
          totalAmount: 1500,
          recordedBy: "KV-ACC-301",
        },
        {
          receiptNo: "KV-VVN-260002",
          admissionNo: "ADM-2018-0413",
          studentName: "Ananya Sharma",
          quarter: "Q1 (Apr-Jun 2026)",
          vvnAmount: 1500,
          tuitionFee: 600,
          totalAmount: 2100,
          recordedBy: "KV-ACC-301",
        },
      ],
    });
  }

  console.log("Rich KV Sec 5 Dwarka Seed Complete!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
