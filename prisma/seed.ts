import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting database seed...');

  // Create test facilitators
  const facilitators = await Promise.all([
    prisma.facilitator.create({
      data: {
        name: 'Priya Kumar',
        phoneNumber: '+919876543210',
        primaryLanguage: 'kannada',
        preferredLLM: 'gpt-4',
        timezone: 'Asia/Kolkata',
        preferredCallTime: '19:00',
        centerLocation: 'Hosapete, Karnataka',
        isActive: true,
        consentGiven: true
      }
    }),
    prisma.facilitator.create({
      data: {
        name: 'Rajesh Sharma',
        phoneNumber: '+919876543211',
        primaryLanguage: 'hindi',
        preferredLLM: 'gemini',
        timezone: 'Asia/Kolkata',
        preferredCallTime: '18:30',
        centerLocation: 'Hosapete, Karnataka',
        isActive: true,
        consentGiven: true
      }
    }),
    prisma.facilitator.create({
      data: {
        name: 'Lakshmi Venkatesh',
        phoneNumber: '+919876543212',
        primaryLanguage: 'tamil',
        preferredLLM: 'gpt-4',
        timezone: 'Asia/Kolkata',
        preferredCallTime: '20:00',
        centerLocation: 'Bengaluru, Karnataka',
        isActive: true,
        consentGiven: true
      }
    }),
    prisma.facilitator.create({
      data: {
        name: 'Arjun Patel',
        phoneNumber: '+919876543213',
        primaryLanguage: 'english',
        preferredLLM: 'gemini',
        timezone: 'Asia/Kolkata',
        preferredCallTime: '19:30',
        centerLocation: 'Bengaluru, Karnataka',
        isActive: true,
        consentGiven: true
      }
    }),
    prisma.facilitator.create({
      data: {
        name: 'Test Facilitator (Inactive)',
        phoneNumber: '+919876543214',
        primaryLanguage: 'kannada',
        preferredLLM: 'gpt-4',
        timezone: 'Asia/Kolkata',
        preferredCallTime: '18:00',
        centerLocation: 'Test Location',
        isActive: false,
        consentGiven: false
      }
    })
  ]);

  console.log(`Created ${facilitators.length} test facilitators`);

  // Create sample system config
  await prisma.systemConfig.upsert({
    where: { key: 'max_daily_calls_per_facilitator' },
    update: { value: '1' },
    create: {
      key: 'max_daily_calls_per_facilitator',
      value: '1'
    }
  });

  await prisma.systemConfig.upsert({
    where: { key: 'scheduler_enabled' },
    update: { value: 'true' },
    create: {
      key: 'scheduler_enabled',
      value: 'true'
    }
  });

  console.log('Created system configuration');

  console.log('\n✅ Database seeded successfully!');
  console.log('\nTest Facilitators:');
  facilitators.forEach((f, i) => {
    console.log(`${i + 1}. ${f.name} (${f.primaryLanguage}, ${f.preferredLLM})`);
    console.log(`   Phone: ${f.phoneNumber}`);
    console.log(`   Call time: ${f.preferredCallTime}`);
    console.log(`   Active: ${f.isActive}`);
    console.log('');
  });
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
