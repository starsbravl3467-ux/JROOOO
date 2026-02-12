interface PrivacyPolicyProps {
  onAccept: () => void;
}

export default function PrivacyPolicy({ onAccept }: PrivacyPolicyProps) {
  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-900 via-slate-900 to-black flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="relative z-10 w-full max-w-2xl">
        {/* Logo */}
        <div className="text-center mb-6">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
            JIRO
          </h1>
          <p className="text-gray-400 text-sm mt-1">AI Assistant</p>
        </div>

        {/* Policy container */}
        <div className="bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 p-6 max-h-[60vh] overflow-y-auto">
          <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
            <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            Политика конфиденциальности
          </h2>

          <div className="space-y-4 text-gray-300 text-sm leading-relaxed">
            <section>
              <h3 className="text-white font-semibold mb-2">1. Общие положения</h3>
              <p>
                JIRO — это голосовой AI-ассистент, разработанный Soul. Мы ценим вашу 
                конфиденциальность и стремимся защитить ваши персональные данные.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">2. Какие данные мы собираем</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-400">
                <li>Голосовые команды (обрабатываются локально в браузере)</li>
                <li>Данные для входа (email, имя пользователя)</li>
                <li>Загруженные музыкальные файлы (хранятся локально на устройстве)</li>
                <li>Настройки и предпочтения пользователя</li>
              </ul>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">3. Как мы используем данные</h3>
              <p>
                Ваши данные используются исключительно для:
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-400 mt-2">
                <li>Обработки голосовых команд и выполнения запросов</li>
                <li>Персонализации вашего опыта использования</li>
                <li>Хранения ваших музыкальных файлов локально</li>
                <li>Улучшения качества сервиса</li>
              </ul>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">4. Доступ к микрофону</h3>
              <p>
                JIRO запрашивает доступ к микрофону для распознавания голосовых команд. 
                Аудио обрабатывается в реальном времени и не записывается на серверы. 
                Вы можете в любой момент отозвать разрешение через настройки браузера.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">5. Хранение данных</h3>
              <p>
                Все ваши данные (музыка, настройки, история) хранятся локально на вашем 
                устройстве в браузере. Мы не передаём ваши данные третьим лицам без 
                вашего согласия.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">6. Безопасность</h3>
              <p>
                Мы используем современные методы защиты данных. Ваш пароль хранится 
                в зашифрованном виде. Соединение защищено протоколом HTTPS.
              </p>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">7. Ваши права</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-400">
                <li>Доступ к своим данным</li>
                <li>Удаление аккаунта и всех связанных данных</li>
                <li>Отзыв согласия на обработку данных</li>
                <li>Экспорт своих данных</li>
              </ul>
            </section>

            <section>
              <h3 className="text-white font-semibold mb-2">8. Контакты</h3>
              <p>
                По вопросам конфиденциальности обращайтесь к разработчику: 
                <span className="text-cyan-400 ml-1">Soul</span>
              </p>
            </section>

            <section className="pt-4 border-t border-white/10">
              <p className="text-gray-500 text-xs">
                Последнее обновление: {new Date().toLocaleDateString('ru-RU')}
              </p>
            </section>
          </div>
        </div>

        {/* Accept button */}
        <div className="mt-6 space-y-3">
          <button
            onClick={onAccept}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-bold text-lg hover:opacity-90 transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Принимаю условия
          </button>
          
          <p className="text-gray-500 text-xs text-center">
            Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности JIRO
          </p>
        </div>
      </div>
    </div>
  );
}
