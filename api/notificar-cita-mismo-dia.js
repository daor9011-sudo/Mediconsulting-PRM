// Función serverless de Vercel — avisa a la doctora, vía push real (FCM),
// cuando recepción agenda una cita NUEVA con fecha de HOY. Pensado para que
// se entere al momento aunque no tenga la Agenda abierta, ej. mientras está
// dando consulta y recepción le mete una cita más a su día.
//
// Mismo patrón que /api/notificar-llego.js (ya configurado en este proyecto):
// usa la misma cuenta de servicio de Firebase (FIREBASE_SERVICE_ACCOUNT) y
// el mismo catálogo de tokens por doctora en Firestore (tokensDoctoras/{doctora}).
// No requiere configuración adicional en Vercel ni en Firebase.

const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  try {
    const { doctora, paciente, hora } = req.body;
    if (!doctora || !paciente) {
      return res.status(400).json({ error: 'Falta doctora o paciente' });
    }

    // 1. Buscar el token guardado de esa doctora en Firestore
    const db = admin.firestore();
    const doc = await db.collection('tokensDoctoras').doc(doctora).get();
    if (!doc.exists || !doc.data().token) {
      return res.status(404).json({ error: 'Esa doctora no tiene notificaciones activadas' });
    }
    const token = doc.data().token;

    // 2. Enviar la notificación push real
    await admin.messaging().send({
      token,
      notification: {
        title: '📅 Nueva cita hoy',
        body: hora ? `${paciente} a las ${hora}` : paciente
      }
    });

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Error enviando notificación de cita del mismo día:', e);
    return res.status(500).json({ error: 'No se pudo enviar la notificación' });
  }
};
